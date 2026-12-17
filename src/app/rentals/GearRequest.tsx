"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
export function GearRequest({
  label,
  scope,
  expand,
}: {
  label: string;
  scope: string;
  expand: boolean;
}) {
  const [state, set] = useState(""),
    [error, err] = useState("");
  return (
    <div id="request" className="missingGear">
      {state === "sent" ? (
        <p role="status">
          Thanks for your request. We’ll use it to find local suppliers. No
          booking has been made.
        </p>
      ) : (
        <details open={expand}>
          <summary>
            Request gear <ArrowRight size={18} />
          </summary>
          <form
            className="formFields"
            onSubmit={async (e) => {
              e.preventDefault();
              if (state === "sending") return;
              const form = new FormData(e.currentTarget);
              set("sending");
              err("");
              try {
                const response = await fetch("/api/support", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "gear",
                    listing: scope,
                    website: "",
                    company_site: form.get("company_site"),
                    email: form.get("email"),
                    message: label + "\n" + form.get("message"),
                  }),
                });
                if (!response.ok)
                  throw Error("Please check the form or try again later.");
                set("sent");
              } catch {
                err("Please check your request or try again later.");
                set("");
              }
            }}
          >
            <p>
              Tell HomeAwayGear what you’re looking for. We’ll use your request
              to recruit suppliers and may email you about this request.
              Availability isn’t guaranteed.
            </p>
            <input
              hidden
              tabIndex={-1}
              name="company_site"
              autoComplete="off"
            />
            <label>
              What do you need, where and when?
              <textarea
                name="message"
                required
                minLength={5}
                maxLength={1800}
                rows={3}
                placeholder="Gear, dates, city or ZIP, and pickup or delivery"
              />
            </label>
            <label>
              Reply email
              <input
                required
                type="email"
                autoComplete="email"
                maxLength={254}
                name="email"
              />
            </label>
            <small>
              Leave out street addresses and payment details.{" "}
              <Link className="textLink" href="/privacy">
                Privacy Policy
              </Link>
            </small>
            {error && <p role="alert">{error}</p>}
            <button className="action" disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Send gear request"}
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
