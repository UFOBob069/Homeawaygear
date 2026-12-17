import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  Store,
  Check,
  ChevronRight,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { catalog } from "@/lib/catalog";
import { method, money, city } from "@/lib/directory";
import {
  guides,
  cityTopics,
  guideUrl,
  selectGuide,
  type Destination,
  type Topic,
} from "@/lib/guides";
import { origin, pageMeta, jsonLd } from "@/lib/seo";
import { GearRequest } from "../GearRequest";
import "../guide.css";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ path?: string[] }> };
const getData = cache(async (key: string) => {
  const { rentals } = await catalog();
  const result = selectGuide(rentals, key ? key.split("/") : []);
  if (!result) notFound();
  return result;
});
async function load({ params }: Props) {
  const { path = [] } = await params;
  if (path.some((part) => !/^[a-z0-9-]+$/.test(part))) notFound();
  return getData(path.join("/"));
}
export async function generateMetadata(props: Props) {
  const { title, intro, place, topic } = await load(props);
  return pageMeta(
    guideUrl(place, topic),
    title + " | HomeAwayGear",
    intro.length > 160
      ? intro.slice(0, 155).replace(/\s+\S*$/, "") + "…"
      : intro,
  );
}
function Topics({ place, items }: { place?: Destination; items: Topic[] }) {
  return (
    <section className="guideBlock">
      <h2>{place ? "Plan your rental in " + place.name : "Browse by gear"}</h2>
      <div className="guideTopics">
        {items.map((g) => (
          <Link prefetch={false} href={guideUrl(place, g)} key={g.slug}>
            <img
              alt=""
              src={"/categories/" + g.icon + ".webp"}
              width="65"
              height="65"
            />
            <div>
              <strong>{g.category}</strong>
              <span>{g.examples.slice(0, 2).join(" · ")}</span>
            </div>
            <ChevronRight size={17} />
          </Link>
        ))}
      </div>
    </section>
  );
}
function Places({ places, topic }: { places: Destination[]; topic?: Topic }) {
  const options = places.filter((p) => !topic || p.available.has(topic.icon));
  if (!options.length) return null;
  return (
    <section className="guideBlock">
      <h2>{topic ? topic.title + " rental guides" : "Plan by destination"}</h2>
      <div className="guidePlaces">
        {options.map((p) => {
          const lead = topic || cityTopics(p)[0];
          return (
            <Link prefetch={false} href={guideUrl(p, topic)} key={p.key}>
              <img
                loading="lazy"
                alt=""
                src={lead ? "/gear/" + lead.photo + ".webp" : "/coast.webp"}
              />
              <div>
                <span>
                  <MapPin size={16} />
                  {p.region}
                </span>
                <strong>{p.name}</strong>
                <ArrowRight size={22} />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
export default async function Rentals(props: Props) {
  const { title, place, topic, note, rows, places, intro, location } =
    await load(props);
  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Rental guides", url: "/rentals" },
  ];
  if (place) crumbs.push({ name: location, url: guideUrl(place) });
  if (topic) crumbs.push({ name: topic.category, url: guideUrl(place, topic) });
  const photo = topic || (place && cityTopics(place)[0]);
  const list = place ? cityTopics(place) : guides;
  const directory = !place && !topic;
  return (
    <>
      <Navbar />
      <main className="wrap guidePage">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd({
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: crumbs.map((c, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: c.name,
                item: origin + c.url,
              })),
            }),
          }}
        />
        <nav className="guideCrumbs" aria-label="Breadcrumb">
          {crumbs.map((c, i) =>
            i === crumbs.length - 1 ? (
              <span key={c.url} aria-current="page">
                {c.name}
              </span>
            ) : (
              <Link key={c.url} href={c.url}>
                {c.name}
                <ChevronRight size={14} />
              </Link>
            ),
          )}
        </nav>
        <header className="guideTop">
          <div>
            <div className="guideLabel">
              <MapPin size={17} />
              {place ? location : topic ? "Gear guide" : "Travel guides"}
            </div>
            <h1>{title}</h1>
            <p>{intro}</p>
            <a
              href={
                directory
                  ? "#destinations"
                  : rows.length
                    ? "#local"
                    : "#request"
              }
              className="action"
            >
              {directory
                ? "Explore destinations"
                : rows.length
                  ? "See rentals"
                  : "Request gear"}
              <ArrowRight size={18} />
            </a>
          </div>
          <img
            alt=""
            src={photo ? "/gear/" + photo.photo + ".webp" : "/coast.webp"}
          />
        </header>
        {directory ? (
          <>
            <div id="destinations">
              <Places places={places} />
            </div>
            <Topics items={guides} />
          </>
        ) : (
          <>
            {topic && (
              <section className="guideAdvice">
                <div>
                  <h2>What to look for</h2>
                  <ul>
                    {topic.examples.map((x) => (
                      <li key={x}>
                        <Check size={17} />
                        {x}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {place
                      ? topic.intro
                      : "Compare suppliers’ rates, included accessories and pickup windows for your dates."}
                  </p>
                </div>
                <div>
                  <h2>
                    <MessageCircle size={23} /> Ask a supplier
                  </h2>
                  <p>“{note?.question || topic.question}”</p>
                  {note && <p>{topic.question}</p>}
                </div>
              </section>
            )}
            {place && !topic && <Topics place={place} items={list} />}
            <section id="local" className="guideBlock">
              <h2>
                {location
                  ? "Local listings in " + place?.name
                  : "Supplier listings"}
              </h2>
              {rows.length ? (
                <>
                  <p>
                    Confirm dates, quantities and total cost directly with each
                    supplier.
                  </p>
                  <div className="guideItems">
                    {rows.map((r) => (
                      <Link
                        key={r.id}
                        prefetch={false}
                        href={
                          "/p/" +
                          encodeURIComponent(r.host.slug) +
                          "?item=" +
                          encodeURIComponent(r.id)
                        }
                      >
                        <img
                          loading="lazy"
                          alt=""
                          src={
                            r.photos[0] ||
                            "/categories/" +
                              (guides.find((g) => g.category === r.category)
                                ?.icon || "all") +
                              ".webp"
                          }
                        />
                        <strong>{r.name}</strong>
                        <span>
                          {r.host.name} · {city(r.host)}
                        </span>
                        <span>{method(r.host)}</span>
                        <b>
                          {r.price == null
                            ? "Ask for pricing"
                            : money(r.price) + " / day"}
                        </b>
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                <p>
                  There are no {topic ? topic.title.toLowerCase() + " " : ""}
                  listings here yet. Tell us what you need so we know which
                  suppliers to invite.
                </p>
              )}
              <GearRequest
                expand={!rows.length}
                label={title}
                scope={(place?.key || "gear") + "--" + (topic?.slug || "all")}
              />
            </section>
            {topic && !place && <Places places={places} topic={topic} />}
            {place && topic && (
              <div className="guideRelated">
                <Link className="textLink" href={guideUrl(place)}>
                  All gear in {place.name} →
                </Link>
                <Link className="textLink" href={guideUrl(undefined, topic)}>
                  More {topic.title.toLowerCase()} rental tips →
                </Link>
              </div>
            )}
          </>
        )}
        <section className="guideCall">
          <Store size={34} />
          <div>
            <h2>
              {place
                ? "Rent out gear in " + place.name + "?"
                : "Have rental gear to offer?"}
            </h2>
            <p>
              Create a storefront and talk directly with travelers. Keep 100% of
              each rental.
            </p>
          </div>
          <Link className="action" href="/hosts">
            List your gear <ArrowRight size={18} />
          </Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
