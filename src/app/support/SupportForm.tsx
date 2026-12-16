"use client";
import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/analytics";
const topics = {
  support: "General or billing help",
  setup: "Free storefront setup",
  founding: "Founding host invitation",
  privacy: "Privacy request",
  report: "Report a listing",
};
export function SupportForm({
  initial,
  listing,
}: {
  initial: string;
  listing: string;
}) {
  const [kind, choose] = useState(
    Object.hasOwn(topics, initial) ? initial : "support",
  );
  const [ref, done] = useState(""),
    [busy, wait] = useState(false),
    [error, err] = useState("");
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    err("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          kind,
          website: data.website || "",
          listing: kind === "report" ? listing : "",
        }),
      });
      const r = await res.json();
      if (!res.ok) throw Error(r.error);
      done(r.ref);
      if (kind === "setup" || kind === "founding") track("setup_request");
    } catch {
      err(
        "Couldn’t send your request. Check the form or email david@homeawaygear.com.",
      );
    } finally {
      wait(false);
    }
  }
  return ref ? (
    <div className="hostCard launchPanel" role="status">
      <h2>Request received</h2>
      <p>Keep this reference for follow-up.</p>
      <b>{ref}</b>
      <Link href="/" className="textLink">
        Explore gear
      </Link>
    </div>
  ) : (
    <form className="launchPanel formFields hostCard" onSubmit={send}>
      <label>
        Topic
        <select value={kind} onChange={(e) => choose(e.target.value)}>
          {Object.entries(topics).map(([v, title]) => (
            <option key={v} value={v}>
              {title}
            </option>
          ))}
        </select>
      </label>
      {kind === "founding" && (
        <p>
          New hosts can request one of 100 invitations. Get 90 days from
          activation, with no card and no automatic renewal. Use the same email
          you’ll use to sign up.
        </p>
      )}
      {kind === "setup" && (
        <p>
          Share your existing rental website. We’ll contact you about getting
          your inventory online. Never send a password.
        </p>
      )}
      {kind === "report" && listing && <p>Listing reference · {listing}</p>}
      <label>
        Reply email
        <input
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
        />
      </label>
      {(kind === "founding" || kind === "setup") && (
        <label>
          Business website {kind === "founding" ? "(optional)" : ""}
          <input
            name="website"
            required={kind === "setup"}
            type="url"
            maxLength={500}
            placeholder="https://"
          />
        </label>
      )}
      <input type="hidden" name="company_site" value="" />
      <label>
        {kind === "founding"
          ? "Where do you rent gear and what do you offer?"
          : "Message"}
        <textarea
          name="message"
          rows={4}
          required
          minLength={5}
          maxLength={2400}
        />
      </label>
      <p className="policyLine">
        We use these details to respond to your request.{" "}
        <Link href="/privacy">Privacy Policy</Link>
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="action" disabled={busy}>
        {busy
          ? "Sending…"
          : kind === "founding"
            ? "Request an invitation"
            : "Send request"}
      </button>
    </form>
  );
}
