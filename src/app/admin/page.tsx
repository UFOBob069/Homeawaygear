"use client";
import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/hooks";
import { auth } from "@/lib/firebase";
import { sendEmailVerification, signOut } from "firebase/auth";
import { plans, planIds, type Plan } from "@/lib/plans";
import { Logo } from "@/components/layout/Navbar";
import Link from "next/link";
import Recruitment from "@/components/Recruitment";
import "./recruitment.css";
type Host = {
  id: string;
  name: string;
  email: string;
  contact: string | null;
  source: string;
  campaign: string;
  medium: string;
  city: string;
  region: string;
  slug: string;
  verified: boolean;
  trial_end: string;
  cadence?: "month" | "year";
  published: boolean;
  paid: boolean;
  paused: boolean;
  status: string;
  plan: Plan;
  items: number;
  leads: number;
  inventory: { id: string; category: string; name: string }[];
};
type Data = {
  members: Host[];
  invites: {
    code_hash: string;
    email: string;
    used_at: string;
    started: boolean;
    expired: boolean;
    expires: string;
    plan: Plan;
    canceled: boolean;
  }[];
  requests: {
    id: string;
    kind: string;
    email: string;
    message: string;
    website: string;
    listing: string;
    resolved: boolean;
    created_at: string;
  }[];
  mail: {
    id: string;
    email: string;
    kind: string;
    state: string;
    attempts: number;
  }[];
  activity: { kind: string; total: number }[];
  review: { host_id: string; kind: string; created_at: string }[];
};
const tabs = [
  "Suppliers",
  "Recruitment",
  "Requests",
  "Promo codes",
  "Inventory",
  "Activity",
  "Delivery",
];
const date = (d: string) => new Date(d).toLocaleDateString("en-US");
export default function Owner() {
  const { user, loading } = useAuth();
  const [data, set] = useState<Data>(),
    [tab, to] = useState(tabs[0]),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [token, code] = useState(""),
    [query, search] = useState("");
  const promoLink =
    "https://www.homeawaygear.com/hosts?utm_source=invite&utm_medium=direct&utm_campaign=trial90#promo=" +
    token;
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.error("Select and copy the text above.");
    }
  }
  const load = useCallback(
    async (body?: object) => {
      if (!user?.emailVerified) return;
      wait(true);
      err("");
      try {
        const headers = {
          Authorization: "Bearer " + (await user.getIdToken()),
          "Content-Type": "application/json",
        };
        if (body) {
          const res = await fetch("/api/owner", {
            method: "POST",
            headers,
            body: JSON.stringify(body),
          });
          const answer = await res.json();
          if (!res.ok) throw Error(answer.error);
          if (answer.code) code(answer.code);
        }
        const res = await fetch("/api/owner", { headers, cache: "no-store" });
        const answer = await res.json();
        if (!res.ok) throw Error(answer.error);
        if (auth.currentUser?.uid === user.uid) set(answer);
      } catch (e) {
        err((e as Error).message);
      } finally {
        wait(false);
      }
    },
    [user],
  );
  useEffect(() => {
    const sync = () =>
      to(location.hash === "#recruitment" ? "Recruitment" : tabs[0]);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    set(undefined);
    code("");
    void load();
  }, [load]);
  const all = data?.members || [],
    paid = all.filter((h) => h.paid);
  const hosts = all.filter((h) =>
    [
      h.name,
      h.city,
      h.email,
      h.contact,
      h.region,
      h.status,
      h.campaign,
      ...h.inventory.flatMap((i) => [i.name, i.id, i.category]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <main className="wrap ownerPage">
      <header>
        <Logo />
        {user && (
          <button className="textLink" onClick={() => signOut(auth)}>
            Sign out
          </button>
        )}
      </header>
      <p className="eyebrow">Eagan Digital LLC · Owner access</p>
      <h1>Supplier dashboard</h1>
      {loading ? (
        <p>Loading…</p>
      ) : !user ? (
        <Link
          className="action"
          href={
            tab === "Recruitment"
              ? "/login?next=admin#recruitment"
              : "/login?next=admin"
          }
        >
          Sign in to manage suppliers
        </Link>
      ) : !user.emailVerified ? (
        <button
          className="action"
          onClick={async () => {
            try {
              await sendEmailVerification(user);
              err("Check your inbox, then sign in again.");
            } catch {
              err("Couldn’t send a verification email. Please try later.");
            }
          }}
        >
          Verify your login email
        </button>
      ) : null}
      {error && (
        <p className="notice" role="status">
          {error}
        </p>
      )}
      {data && (
        <>
          {tab !== "Recruitment" && (
            <section className="ownerGrid">
              {[
                ["Accounts", all.length],
                ["Published", all.filter((h) => h.published).length],
                ["Paid hosts", paid.length],
                [
                  "Monthly plan value",
                  "$" +
                    paid
                      .reduce(
                        (s, h) =>
                          s +
                          (h.cadence === "year"
                            ? plans[h.plan].annual / 12
                            : plans[h.plan].price),
                        0,
                      )
                      .toFixed(2),
                ],
                ["Inquiries", all.reduce((s, h) => s + h.leads, 0)],
                [
                  "Open requests",
                  data.requests.filter((r) => !r.resolved).length,
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </section>
          )}
          <nav>
            {tabs.map((label) => (
              <button
                key={label}
                aria-pressed={tab === label}
                onClick={() => {
                  to(label);
                  history.replaceState(
                    history.state,
                    "",
                    label === "Recruitment" ? "/admin#recruitment" : "/admin",
                  );
                }}
              >
                {label}
              </button>
            ))}
            <button
              disabled={busy}
              title="Refresh dashboard"
              onClick={() => load()}
            >
              Refresh
            </button>
          </nav>
          {tab === "Recruitment" && (
            <Recruitment key={user?.uid} refresh={data} />
          )}
          {(tab === "Suppliers" || tab === "Inventory") && (
            <label className="formFields">
              Search by host, email, city, campaign, category or listing ID
              <input value={query} onChange={(e) => search(e.target.value)} />
            </label>
          )}
          {tab === "Suppliers" &&
            hosts.map((h) => (
              <article key={h.id}>
                <div>
                  <h3>
                    {h.name || "Signup only"} ·{" "}
                    {h.paused
                      ? "Under review"
                      : h.published
                        ? "Live"
                        : h.items
                          ? "Draft"
                          : "Setup incomplete"}
                  </h3>
                  <p>
                    {h.email} ·{" "}
                    {h.verified ? "Inquiry address verified" : "Unconfirmed"} ·{" "}
                    {[h.city, h.region].filter(Boolean).join(", ")}
                  </p>
                  {h.contact && h.contact.toLowerCase() !== h.email && (
                    <p>Inquiry inbox · {h.contact}</p>
                  )}
                  <p>
                    {h.items} gear types · {h.leads} inquiries · {h.plan}{" "}
                    {h.status}
                    {h.cadence &&
                      (h.cadence === "year" ? " · Annual" : " · Monthly")}
                    {h.trial_end && " · Trial ends " + date(h.trial_end)}
                  </p>
                  <small>
                    {[h.source, h.medium, h.campaign]
                      .filter(Boolean)
                      .join(" / ") || "Unattributed"}
                  </small>
                </div>
                <div>
                  {h.published && (
                    <Link className="textLink" href={"/p/" + h.slug}>
                      View store
                    </Link>
                  )}
                  <button
                    className="pill"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          (h.paused ? "Restore" : "Hide") +
                            " the storefront for " +
                            h.email +
                            "? Stripe billing will not change.",
                        )
                      )
                        load({
                          action: h.paused ? "restore" : "pause",
                          id: h.id,
                        });
                    }}
                  >
                    {h.paused ? "Restore" : "Suspend"}
                  </button>
                </div>
              </article>
            ))}
          {tab === "Requests" &&
            data.requests.map((r) => (
              <article key={r.id}>
                <div>
                  <h3>
                    {r.kind} · {date(r.created_at)}
                  </h3>
                  <a href={"mailto:" + r.email} className="textLink">
                    {r.email}
                  </a>
                  <p>{r.website}</p>
                  <p>{r.message}</p>
                  <small>{r.id}</small>
                  {r.listing && (
                    <button
                      className="textLink"
                      onClick={() => {
                        search(r.listing);
                        to("Inventory");
                      }}
                    >
                      Find reported item
                    </button>
                  )}
                </div>
                <button
                  className="pill"
                  disabled={busy}
                  onClick={() =>
                    load({
                      action: r.resolved ? "reopen" : "resolve",
                      id: r.id,
                    })
                  }
                >
                  {r.resolved ? "Reopen" : "Resolve"}
                </button>
              </article>
            ))}
          {tab === "Promo codes" && (
            <>
              <form
                className="launchPanel formFields"
                onChange={() => code("")}
                onSubmit={(e) => {
                  e.preventDefault();
                  code("");
                  load({
                    action: "invite",
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                  });
                }}
              >
                <h2>Give a supplier 90 days free</h2>
                <p>
                  Choose a plan for a new supplier. They can pick monthly or
                  annual billing. Send the link or code yourself. It works once
                  with this email and expires in 30 days. You can revoke it
                  until checkout starts. Stripe collects a card and bills after
                  90 days unless they cancel.
                </p>
                <label>
                  Supplier email
                  <input type="email" name="email" required />
                </label>
                <label>
                  Trial plan
                  <select name="plan">
                    {planIds.map((p) => (
                      <option value={p} key={p}>
                        {plans[p].title}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={busy} className="action">
                  Create private code
                </button>
                {token && (
                  <>
                    <label>
                      Private signup link · Copy before leaving
                      <input
                        readOnly
                        value={promoLink}
                        onFocus={(e) => e.currentTarget.select()}
                      />
                    </label>
                    <label>
                      Promo code · Only shown now
                      <input
                        readOnly
                        value={token}
                        onFocus={(e) => e.currentTarget.select()}
                      />
                    </label>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        className="action"
                        onClick={() => copy(promoLink)}
                      >
                        Copy signup link
                      </button>
                      <button
                        type="button"
                        className="pill"
                        onClick={() => copy(token)}
                      >
                        Copy code
                      </button>
                    </div>
                  </>
                )}
              </form>
              {data.invites.map((i) => (
                <article key={i.code_hash}>
                  <p>
                    {i.email} · {i.plan} ·{" "}
                    {i.used_at
                      ? "Activated " + date(i.used_at)
                      : i.canceled
                        ? "Revoked"
                        : i.expired
                          ? "Expired"
                          : (i.started
                              ? "Checkout started · Expires "
                              : "Expires ") + date(i.expires)}
                  </p>
                  {!i.canceled && !i.used_at && !i.started && !i.expired && (
                    <button
                      className="pill"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Revoke this unused code?")) {
                          code("");
                          load({ action: "revoke", id: i.code_hash });
                        }
                      }}
                    >
                      Revoke
                    </button>
                  )}
                </article>
              ))}
            </>
          )}
          {tab === "Inventory" &&
            hosts.flatMap((h) =>
              h.inventory.map((i) => (
                <article key={i.id}>
                  <div>
                    <h3>
                      {i.name} · {i.category}
                    </h3>
                    <p>
                      {h.city}, {h.region} · {h.name}
                    </p>
                    <small>{i.id}</small>
                  </div>
                  <button
                    className="textLink"
                    onClick={() => {
                      search(h.email);
                      to("Suppliers");
                    }}
                  >
                    Review host
                  </button>
                </article>
              )),
            )}
          {tab === "Activity" && (
            <>
              <p>
                Opted-in activity over the last 30 days. Counts include repeated
                visits.
              </p>
              {data.activity.map((r) => (
                <article key={r.kind}>
                  {r.kind.replaceAll("_", " ")}
                  <b>{r.total}</b>
                </article>
              ))}
              <h2>Billing issues</h2>
              {all
                .filter((h) =>
                  ["unpaid", "past_due", "incomplete"].includes(h.status),
                )
                .map((h) => (
                  <p key={h.id}>
                    {h.email} · {h.status}
                  </p>
                ))}
              {data.review.map((r, i) => (
                <p key={i}>
                  {all.find((h) => h.id === r.host_id)?.email} · {r.kind} ·{" "}
                  {date(r.created_at)}
                </p>
              ))}
            </>
          )}
          {tab === "Delivery" && (
            <>
              <p>
                Pending or failed email submissions. A provider acceptance does
                not confirm inbox delivery.
              </p>
              <button
                className="textLink"
                disabled={busy}
                onClick={() => load({ action: "process" })}
              >
                Process due emails
              </button>
              {data.mail.map((m) => (
                <article key={m.id}>
                  <p>
                    {m.email} · {m.kind} · {m.state} · {m.attempts} attempts
                  </p>
                  {m.state === "failed" && (
                    <button
                      className="pill"
                      disabled={busy}
                      onClick={() => load({ action: "retry", id: m.id })}
                    >
                      Queue retry
                    </button>
                  )}
                </article>
              ))}
            </>
          )}
          {!busy &&
            ((tab === "Suppliers" && !hosts.length) ||
              (tab === "Requests" && !data.requests.length) ||
              (tab === "Inventory" && !hosts.some((h) => h.items)) ||
              (tab === "Delivery" && !data.mail.length)) && (
              <p className="notice">Nothing to show yet.</p>
            )}
        </>
      )}
    </main>
  );
}
