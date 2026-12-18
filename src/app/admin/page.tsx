"use client";
import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import type { User } from "firebase/auth";
import { followUpLabel, type FollowUp } from "@/lib/recruitment";
import { tabs, adminTab, adminUrl } from "@/lib/admin-tabs";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/hooks";
import { auth } from "@/lib/firebase";
import { sendEmailVerification, signOut } from "firebase/auth";
import { plans, type Plan } from "@/lib/plans";
import { Logo } from "@/components/layout/Navbar";
import Link from "next/link";
import Recruitment from "@/components/Recruitment";
import ComposeEmail, { type ComposeHandle } from "@/components/ComposeEmail";
import { Mail, Reply } from "lucide-react";
import "./recruitment.css";
import "./compose.css";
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
    plan: Plan | null;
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
  followUps: (FollowUp & { id: string; business: string; email: string })[];
  mail: {
    id: string;
    email: string;
    kind: string;
    state: string;
    attempts: number;
  }[];
  demand: { guide: string; total: number }[];
  activity: { kind: string; total: number }[];
  review: { host_id: string; kind: string; created_at: string }[];
};
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const getTab = () => adminTab(location.hash);
const initialTab = () => adminTab("");

const date = (d: string) => new Date(d).toLocaleDateString("en-US");
export default function Owner() {
  const { user, loading } = useAuth();
  const [error, err] = useState("");
  const current = useSyncExternalStore(subscribe, getTab, initialTab);
  const [slow, markSlow] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => markSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [loading]);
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
        <p role="status">
          Checking your sign-in…{" "}
          {slow && (
            <button className="textLink" onClick={() => location.reload()}>
              Reload
            </button>
          )}
        </p>
      ) : !user ? (
        <Link className="action" href={adminUrl("#" + current, true)}>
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
      ) : (
        <Dashboard key={user.uid} user={user} current={current} />
      )}
      {error && (
        <p className="notice" role="status">
          {error}
        </p>
      )}
    </main>
  );
}

function Dashboard({
  user,
  current,
}: {
  user: User;
  current: keyof typeof tabs;
}) {
  const tab = tabs[current];
  const composer = useRef<ComposeHandle>(null);
  const request = useRef<AbortController | null>(null);
  const [data, set] = useState<Data>(),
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
      if (request.current) return;
      const controller = new AbortController();
      const { signal } = controller;
      request.current = controller;
      wait(true);
      err("");
      const timer = setTimeout(
        () => {
          controller.abort();
          request.current = null;
          wait(false);
          err(
            body
              ? "The server took too long. Refresh to check whether your change went through."
              : "The dashboard took too long to load. Check your connection and try again.",
          );
        },
        body ? 45000 : 15000,
      );
      signal.addEventListener("abort", () => clearTimeout(timer), {
        once: true,
      });
      try {
        const token = await user.getIdToken();
        if (signal.aborted) return;
        if (auth.currentUser?.uid !== user.uid)
          throw Error("Your sign-in changed. Please sign in again.");
        async function send(change?: object) {
          const res = await fetch("/api/owner", {
            method: change ? "POST" : "GET",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: change ? JSON.stringify(change) : undefined,
            cache: "no-store",
            signal,
          });
          if ((res.status === 401 || res.status === 403) && !signal.aborted) {
            set(undefined);
            code("");
          }
          const answer = await res.json().catch(() => null);
          if (!res.ok || !answer)
            throw Error(
              answer?.error || "Couldn’t load supplier data. Please try again.",
            );
          return answer;
        }
        if (body) {
          const answer = await send(body);
          if (signal.aborted) return;
          if (answer.code) code(answer.code);
        }
        const answer = await send();
        if (signal.aborted) return;
        if (auth.currentUser?.uid !== user.uid)
          throw Error("Your sign-in changed. Please sign in again.");
        set(answer);
      } catch (e) {
        if (!signal.aborted)
          err(
            e instanceof Error && e.message
              ? e.message
              : "Couldn’t load the dashboard.",
          );
      } finally {
        clearTimeout(timer);
        if (request.current === controller) {
          request.current = null;
          wait(false);
        }
      }
    },
    [user],
  );
  useEffect(() => {
    void load();
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [load]);
  useEffect(() => {
    if (tab === "Delivery") void load();
  }, [tab, load]);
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
    <>
      <nav aria-label="Supplier dashboard">
        {Object.entries(tabs).map(([key, label]) => (
          <a
            key={key}
            href={"#" + key}
            aria-current={current === key ? "page" : undefined}
          >
            {label}
          </a>
        ))}
        {data && (
          <button
            disabled={busy}
            title="Refresh dashboard"
            onClick={() => load()}
          >
            {busy ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </nav>
      {tab !== "Recruitment" && (
        <h2 className="ownerHeading" aria-live="polite">
          {tab}
        </h2>
      )}
      {error && (
        <div role="alert" className="notice">
          {error}{" "}
          <button
            type="button"
            className="textLink"
            disabled={busy}
            onClick={() => load()}
          >
            Try again
          </button>
        </div>
      )}
      {!data && !error && <p role="status">Loading {tab.toLowerCase()}…</p>}
      {data && (
        <>
          {tab === "Suppliers" && (
            <section className="ownerGrid">
              {[
                ["Accounts", all.length],
                ["Published", all.filter((h) => h.published).length],
                ["Paid suppliers", paid.length],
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
          <ComposeEmail
            ref={composer}
            uid={user.uid}
            active={current === "compose"}
            members={data.members}
            requests={data.requests}
            refresh={data}
          />
          {tab === "Recruitment" && (
            <Recruitment
              key={user.uid}
              refresh={data}
              email={(to) => composer.current?.start(to)}
            />
          )}
          {(tab === "Suppliers" || tab === "Inventory") && (
            <label className="formFields">
              Search by supplier, email, city, campaign, category or listing ID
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
                <div className="crmTools">
                  <button
                    type="button"
                    className="crmLight"
                    onClick={() => composer.current?.start(h.email)}
                  >
                    <Mail size={16} />
                    Email
                  </button>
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
                    {r.kind === "gear" ? "Gear request" : r.kind} ·{" "}
                    {date(r.created_at)}
                  </h3>
                  <a href={"mailto:" + r.email} className="textLink">
                    {r.email}
                  </a>
                  <p>{r.website}</p>
                  <p className="whitespace-pre-line">{r.message}</p>
                  <small>{r.id}</small>
                  {r.kind === "report" && r.listing && (
                    <button
                      className="textLink"
                      onClick={() => {
                        search(r.listing);
                        location.hash = "inventory";
                      }}
                    >
                      Find reported item
                    </button>
                  )}
                </div>
                <div className="crmTools">
                  <button
                    type="button"
                    className="crmLight"
                    onClick={() => composer.current?.start(r.email, r)}
                  >
                    <Reply size={16} />
                    Reply by email
                  </button>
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
                </div>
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
                  New suppliers can choose any plan with monthly or annual
                  billing. Send the link or code yourself. It works once with
                  this email and expires in 30 days. You can revoke it until
                  checkout starts. Stripe collects a card and bills after 90
                  days unless they cancel.
                </p>
                <label>
                  Supplier email
                  <input type="email" name="email" required />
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
                    {i.email} · {i.plan ? plans[i.plan].title : "Any plan"} ·{" "}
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
                      location.hash = "suppliers";
                    }}
                  >
                    Review supplier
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
              <h2>Gear requests by guide</h2>
              <p>
                Travelers’ submissions over the past 30 days. See Requests for
                dates and details. Repeat requests are counted.
              </p>
              {data.demand?.length ? (
                data.demand.map((d) => (
                  <article key={d.guide}>
                    <strong className="capitalize">
                      {d.guide.replace("--", " · ").replaceAll("-", " ")}
                    </strong>
                    <b>{d.total}</b>
                  </article>
                ))
              ) : (
                <p>No gear requests yet.</p>
              )}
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
                Pending or failed account emails. The daily job also processes
                supplier follow-ups.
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
          {tab === "Suppliers" && !hosts.length && (
            <p className="notice">
              {query
                ? "No suppliers match this search."
                : "No supplier accounts yet."}
            </p>
          )}
          {tab === "Requests" && !data.requests.length && (
            <p className="notice">
              No requests yet. Traveler gear requests, support messages and
              listing reports will appear here.
            </p>
          )}
          {tab === "Inventory" && !hosts.some((h) => h.inventory.length) && (
            <p className="notice">
              {query
                ? "No listings match this search."
                : "No gear listings yet."}
            </p>
          )}
          {tab === "Delivery" && (
            <>
              {!data.mail.length && (
                <p className="notice">No pending or failed account emails.</p>
              )}
              <h2>Supplier follow-ups</h2>
              <p>
                Dates are shown in Central time. Sent means Resend accepted the
                email.
              </p>
              {!data.followUps?.length && (
                <p className="notice">No automatic follow-ups yet.</p>
              )}
              {data.followUps?.map((job) => (
                <article key={job.id}>
                  <div>
                    <strong>{job.business}</strong>
                    <p>{job.email}</p>
                  </div>
                  <p className="crmFollowUp" data-state={job.state}>
                    {followUpLabel(job)}
                  </p>
                </article>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}
