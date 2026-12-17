"use client";
import { useState } from "react";
import { MapPin, Share2, ArrowUpRight, Mail, Globe } from "lucide-react";
import toast from "react-hot-toast";
import { type Host, type Filters, city } from "@/lib/directory";
import { HandoffInfo, HostInquiry } from "./Listing";
import { Modal } from "./ui/Modal";

export function Shop({
  host,
  preview,
  filters,
  count,
}: {
  host: Host;
  preview: boolean;
  filters: Filters;
  count: number;
}) {
  const [contact, show] = useState(false),
    [fallback, copy] = useState("");
  async function share() {
    const url = location.origin + "/p/" + host.slug;
    try {
      if (navigator.share) await navigator.share({ url, title: host.name });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Shop link copied");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") copy(url);
    }
  }
  return (
    <section className="wrap shop">
      <div className="shopCover">
        <img src={host.cover || "/coast.webp"} alt="" />
        {host.sample && (
          <span>{preview ? "Private preview" : "Sample storefront"}</span>
        )}
        {!preview && (
          <button onClick={share} aria-label="Share storefront">
            <Share2 size={17} />
            Share
          </button>
        )}
      </div>
      {fallback && (
        <input
          className="w-full"
          aria-label="Copy storefront link"
          readOnly
          value={fallback}
          onFocus={(e) => e.target.select()}
        />
      )}
      <div className="shopProfile">
        <div>
          <div className="shopAvatar" aria-hidden>
            {host.logo ? (
              <img src={host.logo} alt="" />
            ) : (
              host.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join("")
                .toUpperCase()
            )}
          </div>
          <h1>{host.name}</h1>
          <div className="shopLocation">
            <MapPin size={17} />
            {city(host)}
            {host.radius > 0
              ? " · " + host.radius + " mi service area"
              : ""} · {count} {count === 1 ? "listing" : "listings"}
          </div>
          <p>{host.about}</p>
          {host.website && (
            <a
              className="shopWebsite"
              href={host.website}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
            >
              <Globe size={17} />
              {new URL(host.website).hostname.replace(/^www\./, "")}
              <ArrowUpRight size={17} />
            </a>
          )}
        </div>
        <aside>
          <HandoffInfo host={host} />
          <button
            className="action"
            disabled={preview}
            onClick={() => show(true)}
          >
            <Mail size={18} />
            {preview ? "Contact disabled in preview" : "Contact supplier"}
          </button>
          <small>Confirm dates, quantities and payment directly.</small>
        </aside>
      </div>
      {contact && (
        <Modal label={"Contact " + host.name} onClose={() => show(false)}>
          <HostInquiry host={host} filters={filters} />
        </Modal>
      )}
    </section>
  );
}
