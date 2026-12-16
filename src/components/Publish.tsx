"use client";
import type { Provider } from "@/types";
import { useEffect, useState } from "react";
import Link from "next/link";
import { hostRequest } from "@/lib/host-client";
import { track } from "@/lib/analytics";
import { version } from "@/lib/policies";
export function Publish({ host, count }: { host: Provider; count: number }) {
  const [invite, setInvite] = useState("");
  useEffect(() => {
    try {
      setInvite(sessionStorage.getItem("hag-invite") || "");
    } catch {}
  }, []);
  const [sent, setSent] = useState(false),
    [busy, wait] = useState(false),
    [message, note] = useState("");
  async function act(action: string, code?: string, updates?: boolean) {
    wait(true);
    note("");
    try {
      const result = await hostRequest("launch", {
        action,
        version,
        code: code?.trim(),
        updates,
      });
      if (result.sent) {
        setSent(true);
        note(
          "Check your inbox for a six-digit code. It expires in 15 minutes.",
        );
      }
      if (result.confirmed) note("Email confirmed.");
      if (result.activated) {
        try {
          sessionStorage.removeItem("hag-invite");
        } catch {}
        track("founding_activated");
        note("Your 90 days have started. No card is on file for this offer.");
      }
    } catch (e) {
      note((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const form = (action: string) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    act(action, String(new FormData(e.currentTarget).get("code") || ""));
  };
  return (
    <section className="launchPanel publishBox formFields">
      {count > 0 && (
        <Link
          className="textLink"
          href={host.published ? "/p/" + host.slug : "/preview"}
        >
          {host.published ? "View live storefront" : "Preview your storefront"}
        </Link>
      )}
      {host.paused ? (
        <p>
          Your storefront is under review.{" "}
          <Link href="/support">Contact support</Link>. You can still manage an
          existing subscription.
        </p>
      ) : host.agreement !== version ? (
        <form onSubmit={form("consent")}>
          <label className="checkRow">
            <input required type="checkbox" />
            <span>
              I agree to the{" "}
              <Link href="/terms" target="_blank">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/supplier-agreement" target="_blank">
                Host Agreement
              </Link>
              .
            </span>
          </label>
          <button className="action" disabled={busy}>
            Confirm
          </button>
        </form>
      ) : !host.verified ? (
        <>
          <h2>Confirm your inquiry email</h2>
          <p>
            Travelers’ requests will go to <b>{host.contactEmail}</b>.{" "}
            <Link className="textLink" href="/dashboard/storefront">
              Change address
            </Link>
          </p>
          {sent && (
            <form
              className="flex flex-wrap gap-3 items-end"
              onSubmit={form("confirm")}
            >
              <label>
                Verification code
                <input
                  autoComplete="one-time-code"
                  name="code"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  inputMode="numeric"
                  required
                />
              </label>
              <button disabled={busy} className="action">
                Confirm code
              </button>
            </form>
          )}
          <button
            type="button"
            disabled={busy}
            className={sent ? "textLink" : "action"}
            onClick={() => act("send")}
          >
            {sent ? "Resend code" : "Verify email"}
          </button>
        </>
      ) : !count ? (
        <Link className="textLink" href="/dashboard/items">
          Add your first listing before publishing →
        </Link>
      ) : host.trialEnd && !host.stripeSubscriptionId ? (
        <p>
          {host.published
            ? "Your founding offer ends"
            : "Your founding offer ended"}{" "}
          on{" "}
          {new Date(host.trialEnd).toLocaleDateString("en-US", {
            dateStyle: "long",
          })}
          . It won’t renew automatically. Choosing a paid plan starts billing
          immediately.
        </p>
      ) : !host.stripeSubscriptionId ? (
        <details open={!!invite || undefined}>
          <summary>
            {invite
              ? "Your founding invitation"
              : "Have a founding host invitation?"}
          </summary>
          <form className="launchPanel" onSubmit={form("redeem")}>
            <p>
              Publish for 90 days with the plan on your invitation. No card or
              automatic renewal. Use the same email you were invited with.
            </p>
            <label>
              Invitation code
              <input
                required
                name="code"
                autoComplete="off"
                defaultValue={invite}
                key={invite}
                maxLength={40}
              />
            </label>
            <button disabled={busy} className="action">
              Start my 90 days
            </button>
          </form>
        </details>
      ) : null}
      {message && <p role="status">{message}</p>}
      <label className="checkRow">
        <input
          type="checkbox"
          disabled={busy}
          checked={!!host.updates}
          onChange={(e) => act("updates", undefined, e.target.checked)}
        />
        Setup reminder and monthly performance emails
      </label>
    </section>
  );
}
