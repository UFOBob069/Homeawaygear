"use client";
import { seasonLabel } from "@/lib/shop";
import { track } from "@/lib/analytics";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Mail,
  MapPin,
  Store,
  Truck,
} from "lucide-react";
import {
  method,
  city,
  money,
  categories,
  type Host,
  type Rental,
  type Filters,
} from "@/lib/directory";
import { Modal } from "./ui/Modal";
import { dates } from "./Search";

export function Photo({ item, index = 0 }: { item: Rental; index?: number }) {
  const [error, setError] = useState("");
  const src = item.photos[index];
  return src && src !== error ? (
    <img
      src={src}
      loading="lazy"
      alt={item.name}
      onError={() => setError(src)}
    />
  ) : (
    <img
      className="fallback"
      alt={item.category}
      src={
        "/categories/" +
        (categories.find(([c]) => c === item.category)?.[1] || "all") +
        ".webp"
      }
    />
  );
}
type Props = { item: Rental; saved: boolean; toggle: () => void };
function Save({ item, saved, toggle }: Props) {
  return (
    <button
      className={"circle favorite " + (saved ? "on" : "")}
      aria-label={(saved ? "Unsave " : "Save ") + item.name}
      aria-pressed={saved}
      onClick={toggle}
    >
      <Heart
        strokeWidth={2.2}
        size={19}
        fill={saved ? "currentColor" : "none"}
      />
    </button>
  );
}
export function Price({ item }: { item: Rental }) {
  return item.price == null ? (
    <b>Ask for price</b>
  ) : (
    <>
      <b>{money(item.price)}</b> <span>/ day</span>
    </>
  );
}
export function Card({ open, ...props }: Props & { open: () => void }) {
  const { item } = props;
  return (
    <article className="rental">
      <button className="cardButton" onClick={open}>
        <div className="photo">
          <Photo item={item} />
          {item.soldOut ? (
            <span className="badge unavailableTag">Sold out</span>
          ) : (
            item.host.handoff !== "ask" && (
              <span className="badge">
                {item.host.handoff === "pickup" ? <Store /> : <Truck />}
                {item.host.handoff === "pickup"
                  ? "Pickup only"
                  : item.host.handoff === "both"
                    ? "Delivery available"
                    : "Delivery only"}
              </span>
            )
          )}
        </div>
        <h3>{item.name}</h3>
        {!!item.season?.length && (
          <span className="gearSeason">{seasonLabel(item.season)}</span>
        )}
        <div className="location">
          <MapPin size={15} />
          {city(item.host)}
        </div>
        <div className="price">
          <Price item={item} />
        </div>
      </button>
      <Save {...props} />
    </article>
  );
}
export function HandoffInfo({ host: h }: { host: Host }) {
  return (
    <div className="handoff">
      {h.handoff === "ask" && (
        <span>Ask the supplier about pickup and delivery.</span>
      )}
      {(h.handoff === "pickup" || h.handoff === "both") && (
        <div>
          <Store size={18} />
          <b>Pickup</b>
          {h.pickupHours || "By arrangement"}
        </div>
      )}
      {(h.handoff === "delivery" || h.handoff === "both") && (
        <div>
          <Truck size={18} />
          <b>Delivery</b>
          {h.deliveryHours || "By arrangement"}
        </div>
      )}
      {h.notes && <p>{h.notes}</p>}
    </div>
  );
}
export function Listing({
  filters,
  close,
  preview = false,
  ...props
}: Props & { filters: Filters; close: () => void; preview?: boolean }) {
  const { item } = props,
    h = item.host;
  const [idx, setIdx] = useState(0),
    [contact, setContact] = useState(false);
  useEffect(() => {
    if (!h.sample) track("listing_view", h.slug);
  }, [h.slug, h.sample, item.id]);
  const period = dates(filters);
  return (
    <Modal label={item.name} onClose={close} wide>
      {contact ? (
        <HostInquiry
          item={item}
          host={h}
          filters={filters}
          back={() => setContact(false)}
        />
      ) : (
        <div className="detail">
          <div className="gallery">
            <Photo item={item} index={idx} />
            <Save {...props} />
            {item.photos.length > 1 && (
              <div className="photoControls">
                <button
                  className="circle"
                  aria-label="Previous image"
                  onClick={() =>
                    setIdx((idx + item.photos.length - 1) % item.photos.length)
                  }
                >
                  <ChevronLeft />
                </button>
                <button
                  className="circle"
                  aria-label="Next image"
                  onClick={() => setIdx((idx + 1) % item.photos.length)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
          <div className="pad">
            <small>
              {preview
                ? "Private preview · "
                : h.sample
                  ? "Sample listing · "
                  : ""}
              {item.category}
            </small>
            <h2>{item.name}</h2>
            <div className="location">
              <MapPin size={16} />
              {city(h)} · {method(h)}
            </div>
            <div className="price">
              <Price item={item} />{" "}
              <span>
                {" "}
                · {item.quantity} {item.quantity === 1 ? "unit" : "units"}{" "}
                listed
              </span>
            </div>
            <p className="gearSeason">
              {item.soldOut
                ? "Sold out · Ask about future dates"
                : "Confirm availability with the supplier"}{" "}
              · {seasonLabel(item.season)}
            </p>
            <p>{item.description}</p>
            {!!Object.keys(item.specs || {}).length && (
              <dl className="specDetails">
                {Object.entries(item.specs || {}).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {preview ? (
              <button type="button" className="hostName" onClick={close}>
                <Store size={20} />
                {h.name}
              </button>
            ) : (
              <Link className="hostName" href={"/p/" + h.slug}>
                {h.logo ? <img alt="" src={h.logo} /> : <Store size={20} />}{" "}
                {h.name} <ArrowRight size={16} />
              </Link>
            )}
            <HandoffInfo host={h} />
            {item.blockedFrom && (
              <p>
                Unavailable {item.blockedFrom} – {item.blockedTo}
              </p>
            )}
            <button
              className="action"
              disabled={preview}
              onClick={() => setContact(true)}
            >
              <Mail size={18} />
              {preview
                ? "Contact disabled in preview"
                : item.soldOut
                  ? "Ask about future dates"
                  : "Contact supplier"}
            </button>
            <p className="fine">
              Confirm availability{period ? " for " + period : ""} and pay the
              supplier directly. HomeAwayGear doesn’t process rentals.
            </p>
            {!h.sample && (
              <Link
                className="textLink"
                href={
                  "/support?kind=report&listing=" + encodeURIComponent(item.id)
                }
              >
                Report this listing
              </Link>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function HostInquiry({
  host: h,
  item,
  filters,
  back,
}: {
  host: Host;
  item?: Rental;
  filters: Filters;
  back?: () => void;
}) {
  const [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  const period = dates(filters);
  const [message, setMessage] = useState(
    item
      ? "Hi! Is your " +
          item.name +
          " available" +
          (period ? " for " + period : "") +
          "? Could you confirm the total cost and handoff details?"
      : "Hi! I’m interested in renting gear" +
          (period ? " for " + period : "") +
          ". Could you let me know what’s available and how much it costs?",
  );
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (h.sample) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(e.currentTarget)),
          providerId: h.id,
          itemId: item?.id,
          destination: filters.where || city(h),
          dates: filters.from
            ? [filters.from, filters.to].filter(Boolean).join(" – ")
            : "",
        }),
      });
      if (!res.ok)
        throw new Error(
          res.status === 429
            ? "Please wait before sending more inquiries."
            : "Couldn’t send. Please try again.",
        );
      track("generate_lead");
      if ((await res.json()).first) track("first_inquiry");
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pad inquiry">
      {back && (
        <button className="back" onClick={back}>
          <ArrowLeft size={17} /> {item?.name}
        </button>
      )}
      <h2>Contact {h.name}</h2>
      {h.sample ? (
        <p>This sample shop shows how inquiries work. Sending is disabled.</p>
      ) : (
        <p>
          The supplier can reply to your email. Your information goes only to
          the supplier and HomeAwayGear.
        </p>
      )}
      {sent ? (
        <p role="status">
          Your inquiry is in the supplier’s inbox. They can reply to you by
          email. No booking has been made.
        </p>
      ) : (
        <form onSubmit={send}>
          <h3>Send an inquiry</h3>
          <p className="fine">
            We share your name, email and request with the supplier. By sending,
            you agree to our{" "}
            <Link className="underline" href="/terms" target="_blank">
              terms
            </Link>{" "}
            and acknowledge our{" "}
            <Link className="underline" href="/privacy" target="_blank">
              privacy policy
            </Link>
            .
          </p>
          <input hidden tabIndex={-1} name="company_site" autoComplete="off" />
          <label>
            Your name
            <input required name="name" maxLength={100} />
          </label>
          <label>
            Reply email
            <input type="email" required name="email" maxLength={254} />
          </label>
          <label>
            Message
            <textarea
              name="message"
              required
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="action" disabled={busy || h.sample}>
            {h.sample ? "Sample only" : busy ? "Sending…" : "Send to supplier"}
            <ArrowRight size={18} />
          </button>
        </form>
      )}
    </div>
  );
}
