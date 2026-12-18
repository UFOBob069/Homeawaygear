"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  ArrowRight,
  UserPlus,
  Upload,
  Link2,
  Mail,
  Check,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import { Modal } from "@/components/ui/Modal";
import { hostRequest } from "@/lib/host-client";
import { parseCSV } from "@/lib/import";
import {
  stage,
  invitationCopy,
  contactHeader,
  requestLink,
  type Prospect,
  canResend,
  followUpLabel,
} from "@/lib/recruitment";

import type { MailPreview } from "@/lib/invite-email";

const call = (body?: object) =>
  hostRequest("owner/recruitment", body, body ? "POST" : "GET");
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function eligible(p: Prospect) {
  return (
    !!p.permission &&
    !p.unsubscribed_at &&
    !p.joined &&
    !p.used_at &&
    !p.started &&
    (!p.active_code ||
      (!!p.outreach_id && p.state !== "sent" && !p.canceled && !p.expired))
  );
}
export default function Recruitment({
  refresh,
  email,
}: {
  refresh: object;
  email: (to: string) => void;
}) {
  const [data, set] = useState<{ rows: Prospect[]; configured: boolean }>(),
    [busy, wait] = useState(false),
    [sending, setSending] = useState(false),
    [mode, view] = useState<"Email" | "Mobile" | "Plain text">("Email"),
    [error, err] = useState(""),
    [query, search] = useState(""),
    [filter, select] = useState("Everyone");
  const [panel, open] = useState<
    "contact" | "compose" | "preview" | "import" | "suppress" | "success" | null
  >(null);
  const [person, pick] = useState<Prospect>(),
    [preview, review] = useState<MailPreview>(),
    [allowed, allow] = useState(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const requested = ++generation.current;
    const result = await call();
    if (requested === generation.current) set(result);
    return result.rows as Prospect[];
  }, []);
  useEffect(() => {
    void load().catch((e) => err(e.message));
  }, [load, refresh]);
  async function run(work: () => Promise<void>) {
    if (busy) return;
    wait(true);
    err("");
    try {
      await work();
    } catch (e) {
      err((e as Error).message);
      await load().catch(() => {});
    } finally {
      wait(false);
    }
  }
  function close() {
    if (!busy) {
      open(null);
      err("");
    }
  }
  function edit(p?: Prospect) {
    pick(p);
    allow(!!p?.permission);
    err("");
    open("contact");
  }
  function compose(p: Prospect) {
    pick(p);
    review(undefined);
    view("Email");
    err("");
    open("compose");
  }
  function resend(p: Prospect) {
    void run(async () => {
      const mail = await call({
        action: "preview-resend",
        contact: p.id,
        id: p.outreach_id,
      });
      pick(p);
      review(mail);
      view("Email");
      open("preview");
    });
  }
  async function send(p: Prospect, mail: MailPreview) {
    setSending(true);
    try {
      const result = await call({
        action: mail.resend ? "resend" : "send",
        id: mail.id,
        contact: p.id,
        fingerprint: mail.fingerprint,
        confirmed: true,
      });
      // Discard in-flight draft loads. Show the confirmed send immediately,
      // even if refreshing the rest of the list takes longer or fails.
      ++generation.current;
      set(
        (current) =>
          current && {
            ...current,
            rows: current.rows.map((row) =>
              row.id !== p.id
                ? row
                : {
                    ...row,
                    state: "sent" as const,
                    sent_at: result.sent_at || new Date().toISOString(),
                    outreach_id: mail.id,
                    active_code: true,
                  },
            ),
          },
      );
      open("success");
      void load().catch(() =>
        toast.error("Sent. Refresh to get the latest contact details."),
      );
    } finally {
      setSending(false);
    }
  }
  const rows = data?.rows || [];
  const now = new Date(),
    today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  const due = (p: Prospect) =>
    !!p.follow_up && p.follow_up <= today && !p.unsubscribed_at && !p.joined;
  const filters: Record<string, (p: Prospect) => boolean> = {
    Everyone: () => true,
    "Ready to invite": eligible,
    "Follow up today": due,
    "Awaiting permission": (p) =>
      !p.permission && !p.joined && !p.unsubscribed_at,
    Sent: (p) => !!p.sent_at,
    "Email signups": (p) => !!p.signup_at,
    "Trial starts": (p) => !!p.used_at,
    Paid: (p) => !!p.paid,
    "Opted out": (p) => !!p.unsubscribed_at,
  };
  const visible = rows.filter(
    (p) =>
      filters[filter](p) &&
      [p.business, p.contact, p.email, p.city, stage(p), p.notes]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const retry =
    person?.state &&
    person.state !== "sent" &&
    person.state !== "draft" &&
    !!person.active_code;
  const initial = person && invitationCopy(person);
  const issue = error && (
    <p role="alert" className="notice">
      {error}
    </p>
  );
  return (
    <section className="crm">
      <div className="crmTitle">
        <div>
          <h2>Recruit suppliers</h2>
          <p>
            Each code is valid for 30 days. The 90-day free trial starts at
            checkout.
          </p>
        </div>
        <div className="crmTools">
          <button
            className="textLink"
            onClick={() =>
              navigator.clipboard.writeText(requestLink).then(
                () => toast.success("Invitation request link copied"),
                () => err(requestLink),
              )
            }
          >
            <Link2 size={17} /> Copy request link
          </button>
          <button className="crmLight" onClick={() => open("import")}>
            <Upload size={16} /> Import CSV
          </button>
          <button className="action" onClick={() => edit()}>
            <UserPlus size={17} /> Add supplier
          </button>
        </div>
      </div>
      {!panel && issue}
      {data && !data.configured && (
        <p className="notice">
          Recruitment email needs a sending address, mail key, signing secret
          and business address.
        </p>
      )}
      {!data && !error && <p>Loading contacts…</p>}
      {data && (
        <>
          <div className="crmSummary">
            {[
              "Ready to invite",
              "Follow up today",
              "Sent",
              "Email signups",
              "Trial starts",
              "Paid",
            ].map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => select(filter === k ? "Everyone" : k)}
              >
                <span>{k}</span>
                <b>{rows.filter(filters[k]).length}</b>
              </button>
            ))}
          </div>
          <div className="crmSearch">
            <label>
              <Search size={18} />
              <input
                aria-label="Search suppliers"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Business, city, email…"
              />
            </label>
            <select
              aria-label="Filter prospects"
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              {Object.keys(filters).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          {visible.map((p) => (
            <article key={p.id}>
              <div className="crmName">
                <h3>{p.business}</h3>
                <p>{[p.contact, p.city].filter(Boolean).join(" · ")}</p>
                {p.email}
              </div>
              <div className="crmState">
                <strong>{stage(p)}</strong>
                {p.published && <span> · Live</span>}
                {p.sent_at && <p>Sent {date(p.sent_at)}</p>}
                {p.sent_at && p.autoFollowUps === false && (
                  <p>Automatic follow-ups off</p>
                )}
                {p.followUps?.map((job) => (
                  <p
                    className="crmFollowUp"
                    key={job.kind}
                    data-state={job.state}
                  >
                    {followUpLabel(job)}
                  </p>
                ))}
                {p.signup_at && <p>Joined {date(p.signup_at)} via invite</p>}
                {p.follow_up && !p.joined && (
                  <p className={due(p) ? "due" : ""}>
                    Personal reminder {date(p.follow_up + "T12:00")}
                  </p>
                )}
              </div>
              <div className="crmTools">
                <button className="crmLight" onClick={() => edit(p)}>
                  {p.unsubscribed_at ? "View" : "Details"}
                </button>
                {p.permission && !p.unsubscribed_at && (
                  <button className="crmLight" onClick={() => email(p.email)}>
                    Email
                  </button>
                )}
                {canResend(p) && (
                  <button
                    className="crmLight"
                    disabled={busy || !data.configured}
                    onClick={() => resend(p)}
                  >
                    <Mail size={16} /> Resend invite
                  </button>
                )}
                {eligible(p) && (
                  <button
                    disabled={!data.configured}
                    className="action"
                    onClick={() => compose(p)}
                  >
                    <Mail size={16} />
                    {p.active_code ? "Review draft" : "Write invite"}
                  </button>
                )}
              </div>
            </article>
          ))}
          {!visible.length && (
            <div className="crmEmpty">
              {rows.length ? (
                <>
                  <h3>No matching contacts</h3>
                  <button
                    className="textLink"
                    onClick={() => {
                      search("");
                      select("Everyone");
                    }}
                  >
                    Show everyone
                  </button>
                </>
              ) : (
                <>
                  <h3>Start your list</h3>
                  <p>
                    Add a supplier or share{" "}
                    <a className="textLink" href="/invite" target="_blank">
                      the invitation request form
                    </a>
                    . New requests appear here for review before you send.
                  </p>
                </>
              )}
            </div>
          )}
          <p className="crmHelp">
            Sent means Resend accepted the message. Email signups used the
            invitation link with the same address. Trial starts use the invite
            code. Paid counts active paying suppliers. Totals show each
            contact’s latest invitation.
          </p>
        </>
      )}
      {panel && (
        <Modal
          key={panel}
          label="Supplier recruitment"
          wide={panel === "preview"}
          onClose={close}
        >
          <div className="pad formFields crmPanel" key={panel}>
            {panel === "import" && (
              <>
                <h2>Import suppliers</h2>
                <p>
                  Up to 250 contacts. Existing addresses are skipped. Importing
                  won’t grant email permission or send anything.
                </p>
                <a
                  className="textLink"
                  href={
                    "data:text/csv;charset=utf-8," +
                    encodeURIComponent(contactHeader + "\r\n")
                  }
                  download="suppliers.csv"
                >
                  Download CSV template
                </a>
                <form
                  className="formFields"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const file = new FormData(event.currentTarget).get(
                      "file",
                    ) as File;
                    void run(async () => {
                      const contacts = parseCSV(
                        await file.text(),
                        contactHeader,
                      ).map(
                        (
                          [business, email, contact = "", city = "", ...rest],
                          i,
                        ) => {
                          if (!business || !email || rest.length)
                            throw Error("Check row " + (i + 2) + ".");
                          return { business, email, contact, city };
                        },
                      );
                      const result = await call({ action: "import", contacts });
                      toast.success(
                        result.added +
                          " added · " +
                          (contacts.length - result.added) +
                          " skipped",
                      );
                      open(null);
                      select("Everyone");
                      search("");
                      await load();
                    });
                  }}
                >
                  <label>
                    Supplier CSV
                    <input
                      type="file"
                      name="file"
                      required
                      accept=".csv,text/csv"
                    />
                  </label>
                  <button className="action" disabled={busy}>
                    Import contacts
                  </button>
                </form>
              </>
            )}
            {panel === "contact" && (
              <>
                <h2>{person ? "Supplier details" : "Add supplier"}</h2>
                <form
                  className="formFields"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget),
                      write =
                        (
                          event.nativeEvent as SubmitEvent
                        ).submitter?.getAttribute("value") === "write";
                    void run(async () => {
                      const result = await call({
                        ...Object.fromEntries(form),
                        action: "save",
                        id: person?.id,
                        followUp: form.get("followUp") || null,
                      });
                      const updated = await load(),
                        saved = updated.find((p) => p.id === result.id);
                      if (write && saved && eligible(saved)) {
                        compose(saved);
                      } else {
                        open(null);
                        toast.success("Supplier saved");
                      }
                      if (!person) {
                        select("Everyone");
                        search("");
                      }
                    });
                  }}
                >
                  <fieldset
                    disabled={!!person?.unsubscribed_at}
                    className="formFields"
                  >
                    <label>
                      Business name
                      <input
                        name="business"
                        required
                        maxLength={120}
                        defaultValue={person?.business}
                      />
                    </label>
                    <label>
                      Email
                      <input
                        name="email"
                        type="email"
                        required
                        readOnly={!!person}
                        maxLength={254}
                        defaultValue={person?.email}
                      />
                    </label>
                    <div className="pair">
                      <label>
                        First name
                        <input
                          name="contact"
                          maxLength={120}
                          defaultValue={person?.contact}
                        />
                      </label>
                      <label>
                        City
                        <input
                          name="city"
                          maxLength={120}
                          defaultValue={person?.city}
                        />
                      </label>
                    </div>
                    <label>
                      Personal reminder date (no email)
                      <input
                        type="date"
                        name="followUp"
                        defaultValue={person?.follow_up || ""}
                      />
                    </label>
                    <label>
                      Private notes
                      <textarea
                        name="notes"
                        rows={2}
                        maxLength={2000}
                        defaultValue={person?.notes}
                      />
                    </label>
                    {person?.unsubscribed_at ? (
                      <p>Opted out on {date(person.unsubscribed_at)}</p>
                    ) : person?.permission ? (
                      <p>
                        Permission recorded {date(person.consent_at!)} ·{" "}
                        {person.permission}
                      </p>
                    ) : (
                      <>
                        <label className="crmConsent">
                          <input
                            type="checkbox"
                            checked={allowed}
                            onChange={(e) => allow(e.target.checked)}
                          />{" "}
                          This supplier asked for an email invitation.
                        </label>
                        {allowed && (
                          <label>
                            Where and when did they ask?
                            <input
                              name="permission"
                              required
                              minLength={4}
                              maxLength={300}
                              placeholder="e.g. Phone call on June 5"
                            />
                          </label>
                        )}
                      </>
                    )}
                  </fieldset>
                  {person?.active_code && !person.outreach_id && (
                    <p>
                      There’s already a code for this address. Manage it in
                      Promo codes.
                    </p>
                  )}
                  {!person?.unsubscribed_at && (
                    <>
                      <div className="crmTools">
                        <button
                          disabled={busy}
                          className={allowed ? "crmLight" : "action"}
                        >
                          Save contact
                        </button>
                        {allowed &&
                          data?.configured &&
                          (!person ||
                            eligible({ ...person, permission: "yes" })) && (
                            <button
                              disabled={busy}
                              className="action"
                              value="write"
                            >
                              Save & write email <ArrowRight size={16} />
                            </button>
                          )}
                      </div>
                      {person && (
                        <button
                          type="button"
                          className="textLink"
                          onClick={() => open("suppress")}
                        >
                          Stop recruitment emails
                        </button>
                      )}
                    </>
                  )}
                </form>
              </>
            )}
            {panel === "suppress" && person && (
              <>
                <h2>Stop invitations?</h2>
                <p>
                  {person.email} will be permanently excluded from recruitment
                  emails, including future imports.
                </p>
                <button
                  className="action"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await call({ action: "suppress", id: person.id });
                      open(null);
                      await load();
                    })
                  }
                >
                  Stop recruitment emails
                </button>
              </>
            )}
            {panel === "compose" && person && initial && (
              <>
                <h2>
                  {retry ? "Review previous email" : "Write an invitation"}
                </h2>
                <p>
                  {person.business} · {person.email}
                </p>
                <form
                  className="formFields"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void run(async () => {
                      const mail = await call({
                        action: "draft",
                        contact: person.id,
                        subject: form.get("subject"),
                        intro: form.get("intro"),
                        followUps: form.has("followUps"),
                      });
                      review(mail);
                      pick({
                        ...person,
                        subject: String(form.get("subject")),
                        intro: String(form.get("intro")),
                        autoFollowUps: mail.followUps,
                        active_code: true,
                        state: retry ? person.state : "draft",
                        outreach_id: mail.id,
                      });
                      open("preview");
                      void load().catch(() =>
                        toast.error("Refresh to see the latest draft."),
                      );
                    });
                  }}
                >
                  <p className="crmHelp">
                    Redeem within 30 days of issue. The supplier gets 90 days
                    free on any plan starting at checkout.
                  </p>
                  <label>
                    Subject
                    <input
                      name="subject"
                      required
                      readOnly={!!retry}
                      maxLength={280}
                      defaultValue={
                        person.active_code &&
                        (retry ||
                          person.subject !==
                            "An invitation for " + person.business)
                          ? person.subject
                          : initial.subject
                      }
                    />
                  </label>
                  <label>
                    Personal message
                    <textarea
                      name="intro"
                      required
                      readOnly={!!retry}
                      rows={8}
                      maxLength={1500}
                      defaultValue={
                        person.active_code &&
                        (retry ||
                          !person.intro?.includes(
                            "the founder of HomeAwayGear. We help travelers",
                          ))
                          ? person.intro
                          : initial.intro
                      }
                    />
                  </label>
                  {!retry && (
                    <label className="crmConsent crmAuto">
                      <input
                        type="checkbox"
                        name="followUps"
                        defaultChecked={
                          !person.active_code || person.autoFollowUps !== false
                        }
                      />
                      <span>
                        <b>Send two automatic follow-ups</b>
                        <small>
                          On days 10 and 20 after this invite. They stop if the
                          supplier signs up, starts a trial or opts out.
                        </small>
                      </span>
                    </label>
                  )}
                  <p>
                    {retry
                      ? "Check the original send in Resend first. A retry uses the same message and code."
                      : "The preview includes the private code, signup link, pricing, business address and unsubscribe link. Nothing is sent until you confirm."}
                  </p>
                  <button className="action" disabled={busy}>
                    {busy
                      ? "Preparing preview…"
                      : person.active_code
                        ? "Preview email"
                        : "Generate code & preview"}
                  </button>
                </form>
              </>
            )}
            {panel === "preview" && preview && person && (
              <>
                <h2>
                  {preview.resend
                    ? "Review before resending"
                    : "Review invitation"}
                </h2>
                <p>
                  From {preview.from}
                  <br />
                  To {preview.to}
                  <br />
                  Replies go to {preview.reply}
                </p>
                <strong>{preview.subject}</strong>
                <div className="inviteTerms">
                  <strong>90 days free from checkout</strong>
                  <span>
                    Redeem within 30 days of issue, by {preview.redeemBy}.
                  </span>
                  {!preview.resend && (
                    <span>
                      {preview.followUps
                        ? "Follow-ups on days 10 and 20 if the code is still valid."
                        : "Automatic follow-ups off."}
                    </span>
                  )}
                  {preview.resend && (
                    <span>
                      This sends another email with the same code, signup link
                      and deadline. Follow-up dates stay the same.
                    </span>
                  )}
                </div>
                <div
                  role="group"
                  aria-label="Preview format"
                  className="inviteModes"
                >
                  {(["Email", "Mobile", "Plain text"] as const).map((tab) => (
                    <button
                      key={tab}
                      aria-pressed={mode === tab}
                      onClick={() => view(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                {mode === "Plain text" ? (
                  <pre>{preview.text}</pre>
                ) : (
                  <iframe
                    title="Supplier invitation preview"
                    sandbox="allow-same-origin"
                    referrerPolicy="no-referrer"
                    className={
                      mode === "Mobile" ? "inviteFrame phone" : "inviteFrame"
                    }
                    srcDoc={preview.html}
                  />
                )}
                <button
                  className="action"
                  disabled={busy}
                  onClick={() => run(() => send(person, preview))}
                >
                  <Mail size={18} />
                  {sending
                    ? "Sending…"
                    : preview.resend
                      ? "Resend to " + preview.to
                      : retry
                        ? "Retry same invitation"
                        : "Send to " + preview.to}
                </button>
                {!retry && !preview.resend && (
                  <button
                    disabled={busy}
                    className="textLink"
                    onClick={() => open("compose")}
                  >
                    Edit email
                  </button>
                )}
              </>
            )}
            {panel === "success" && (
              <>
                <Check color="var(--teal)" />
                <h2>
                  {preview?.resend ? "Invitation resent" : "Invitation sent"}
                </h2>
                <p>
                  Resend accepted your email for {person?.business}. You’ll see
                  their signup here when they join through the link.
                </p>
                <button className="action" onClick={close}>
                  Back to suppliers
                </button>
              </>
            )}
            {issue}
          </div>
        </Modal>
      )}
    </section>
  );
}
