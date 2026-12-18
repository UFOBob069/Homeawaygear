"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";
export function RequestInvitation() {
  const [busy, wait] = useState(false),
    [done, finish] = useState(false),
    [error, err] = useState("");
  return done ? (
    <section className="inviteCard">
      <CheckCircle2 size={36} color="var(--teal)" />
      <h2>Thanks for reaching out.</h2>
      <p>
        We’ll review your request. If we have an invitation for you, it will
        come by email. No account or subscription has been created.
      </p>
      <Link href="/" className="textLink">
        Browse gear
      </Link>
    </section>
  ) : (
    <form
      className="formFields inviteCard"
      onSubmit={async (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.currentTarget));
        wait(true);
        err("");
        try {
          const result = await fetch("/api/invite", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (!result.ok)
            throw Error((await result.json()).error || "Please try again.");
          finish(true);
        } catch (e) {
          err((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>Request an invitation</h2>
      <p>We review each request personally. No card needed to ask.</p>
      <label>
        Business or shop name
        <input
          name="business"
          autoComplete="organization"
          maxLength={120}
          required
        />
      </label>
      <div className="pair">
        <label>
          First name
          <input
            name="contact"
            autoComplete="given-name"
            maxLength={120}
            required
          />
        </label>
        <label>
          City
          <input
            name="city"
            autoComplete="address-level2"
            required
            maxLength={120}
          />
        </label>
      </div>
      <label>
        Business email
        <input
          type="email"
          name="email"
          maxLength={254}
          autoComplete="email"
          required
        />
      </label>
      <input
        type="text"
        hidden
        name="company_site"
        autoComplete="off"
        tabIndex={-1}
        aria-hidden
      />
      <label className="inviteCheck">
        <input type="checkbox" name="consent" value="yes" required /> Email me a
        HomeAwayGear supplier invitation, a promotional offer and up to two
        reminders. I can unsubscribe anytime.
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="action" disabled={busy}>
        {busy ? "Sending request…" : "Request invitation"}{" "}
        <ArrowRight size={18} />
      </button>
      <small>
        See how we use your details in our{" "}
        <Link href="/privacy" className="textLink">
          Privacy Policy
        </Link>
        .
      </small>
    </form>
  );
}
