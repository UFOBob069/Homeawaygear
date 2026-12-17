import Link from "next/link";
import { ArrowRight, Sun } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { origin, pageMeta, jsonLd } from "@/lib/seo";
import "../rentals/guide.css";
export const metadata = pageMeta(
  "/about",
  "About HomeAwayGear | Meet the people behind the directory",
  "David Eagan started HomeAwayGear to connect travelers with local gear rental suppliers. Learn how rentals work, who gets paid and how to reach us.",
);
export default function About() {
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "HomeAwayGear",
    legalName: "Eagan Digital LLC",
    url: origin,
    logo: origin + "/apple-icon.png",
    founder: { "@type": "Person", name: "David Eagan" },
    email: "david@homeawaygear.com",
  };
  return (
    <>
      <Navbar />
      <main className="wrap aboutPage">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(organization) }}
        />
        <header className="aboutHero">
          <div>
            <div className="guideLabel">
              <Sun size={19} /> About HomeAwayGear
            </div>
            <h1>
              Bring less.
              <br />
              <span>Find it there.</span>
            </h1>
            <p>
              A crib for a week in Orlando. Two beach chairs for a weekend in
              San Diego. HomeAwayGear helps you find people nearby who rent the
              things you’d rather leave at home.
            </p>
            <Link className="action" href="/rentals">
              Explore rental guides <ArrowRight size={18} />
            </Link>
          </div>
          <img alt="" src="/coast.webp" />
        </header>
        <section className="aboutNote">
          <h2>A note from David</h2>
          <p>
            I’m David Eagan, the founder of HomeAwayGear. I started this
            directory because a trip can call for all kinds of gear, and it’s
            hard to know who has what when you’re new to a place.
          </p>
          <p>
            I wanted travelers to be able to ask a local supplier a simple
            question like “Can you bring a stroller to our hotel on Friday?” and
            give rental businesses a way to meet customers without giving up a
            share of every rental.
          </p>
        </section>
        <div className="aboutSteps">
          {[
            [
              "all",
              "Find the right gear",
              "Browse by city and category. Look at photos, prices, quantities and pickup or delivery options. Sample listings are labeled and can’t take inquiries.",
            ],
            [
              "bike",
              "Talk to the supplier",
              "Ask about dates, fit, the full price and return arrangements. Confirm the details directly before you pay.",
            ],
            [
              "beach",
              "Know who you’re paying",
              "You pay the supplier for your rental. Suppliers pay us a flat listing fee starting at $5 a month. We take no commission on rentals.",
            ],
          ].map(([icon, title, copy]) => (
            <article key={title}>
              <img alt="" src={"/categories/" + icon + ".webp"} />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
        <section className="aboutNote">
          <h2>Get in touch</h2>
          <p>
            Eagan Digital LLC operates HomeAwayGear. The supplier handles your
            rental agreement, payments, cancellations and returns. We can help
            with the directory, your listing or a concern about a supplier.
          </p>
          <p>
            Reach David at{" "}
            <a className="textLink" href="mailto:david@homeawaygear.com">
              david@homeawaygear.com
            </a>{" "}
            or{" "}
            <Link className="textLink" href="/support">
              send a support request
            </Link>
            .
          </p>
        </section>
        <section className="guideCall">
          <div>
            <h2>Run a rental business?</h2>
            <p>See what a supplier storefront looks like and compare plans.</p>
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
