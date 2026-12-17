"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Mail,
  Send,
  UserRound,
} from "lucide-react";
import { auth } from "@/lib/firebase";
import { invitationSender, replyAddress } from "@/lib/recruitment";
import type { EmailPreview } from "@/lib/admin-email";

type RequestInfo = { id: string; message: string; kind: string; email: string };
export type ComposeHandle = {
  start: (to: string, request?: RequestInfo) => void;
};
type Receipt = {
  email: string;
  status: "sending" | "failed" | "sent" | "uncertain";
  created_at: string;
};
type History = { configured: boolean; recent: Receipt[] };
const labels = {
  sent: "Accepted",
  sending: "Sending",
  failed: "Rejected",
  uncertain: "Unconfirmed",
};

async function emailApi(uid: string, body?: object, signal?: AbortSignal) {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw Error("Sign in again to continue.");
  const token = await user.getIdToken();
  if (auth.currentUser?.uid !== uid)
    throw Error("Your account changed. Please sign in again.");
  const response = await fetch("/api/owner/email", {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
    signal: signal || AbortSignal.timeout(25000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error || "Email is unavailable. Try again.");
  return result;
}

export default function ComposeEmail({
  ref,
  uid,
  active,
  members,
  requests,
  refresh,
}: {
  ref: Ref<ComposeHandle>;
  uid: string;
  active: boolean;
  members: { email: string; name: string }[];
  requests: RequestInfo[];
  refresh: object;
}) {
  const [to, setTo] = useState(""),
    [subject, setSubject] = useState(""),
    [body, setBody] = useState("");
  const [original, setOriginal] = useState<RequestInfo>();
  const [preview, setPreview] = useState<EmailPreview>();
  const [allowed, allow] = useState(false),
    [busy, wait] = useState(false);
  const [error, setError] = useState(""),
    [sent, setSent] = useState("");
  const [history, setHistory] = useState<History>(),
    [historyError, warn] = useState(false);
  const [revision, update] = useState(0);
  const pending = useRef(false);
  const reset = useCallback(
    (address = "", request?: RequestInfo) => {
      if (pending.current) return false;
      if (
        (body.trim() || subject.trim()) &&
        !confirm("Discard this unsent draft?")
      )
        return false;
      setTo(address);
      setOriginal(request);
      setSubject(request ? "Re: Your HomeAwayGear request" : "");
      setBody("");
      setPreview(undefined);
      setSent("");
      setError("");
      allow(false);
      return true;
    },
    [body, subject],
  );

  useImperativeHandle(
    ref,
    () => ({
      start: (address, request) => {
        if (!reset(address, request)) return;
        location.hash = "compose";
        window.scrollTo(0, 0);
      },
    }),
    [reset],
  );

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(15000),
    ]);
    void emailApi(uid, undefined, signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setHistory(data);
          warn(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) warn(true);
      });
    return () => controller.abort();
  }, [active, refresh, uid, revision]);

  if (!active) return null;
  const addresses = new Map(requests.map((r) => [r.email, "Request"]));
  for (const m of members) addresses.set(m.email, m.name || "Supplier");
  async function submit() {
    if (pending.current || (preview && !allowed)) return;
    pending.current = true;
    wait(true);
    setError("");
    try {
      const fields = { to, subject, body, requestId: original?.id };
      if (!preview) {
        const draft = await emailApi(uid, { action: "preview", ...fields });
        setPreview(draft);
        allow(false);
      } else {
        const result = await emailApi(uid, {
          action: "send",
          ...fields,
          confirmed: true,
          ticket: preview.ticket,
        });
        if (!result.sent)
          throw Error("Check recent activity before sending again.");
        setSent(to.trim());
        setPreview(undefined);
        setTo("");
        setSubject("");
        setBody("");
        setOriginal(undefined);
        allow(false);
      }
    } catch (e) {
      setError(
        e instanceof Error && e.name === "Error"
          ? e.message
          : preview
            ? "Couldn’t confirm the send. Check recent activity before retrying this preview."
            : "Couldn’t load your preview. Try again.",
      );
    } finally {
      wait(false);
      pending.current = false;
      if (preview) update((i) => i + 1);
    }
  }

  return (
    <section className="composeGrid" aria-label="Personal email">
      <div className="composeCard">
        {sent ? (
          <div className="noteSuccess" role="status">
            <CheckCircle2 size={37} />
            <h3>Accepted by Resend</h3>
            <p>
              Your email to <strong>{sent}</strong> was accepted for sending.
              Replies go to {replyAddress}.
            </p>
            <button className="action" onClick={() => reset()}>
              <Mail size={17} />
              Write another email
            </button>
          </div>
        ) : (
          <>
            <div className="noteIntro">
              <span>
                <Mail size={20} />
              </span>
              <div>
                <h3>
                  {preview
                    ? "Review your email"
                    : original
                      ? "Reply to a request"
                      : "New message"}
                </h3>
                <p>
                  {preview
                    ? "Check the recipient and message before sending."
                    : "Send a personal email to one person. No promo code is added."}
                </p>
              </div>
            </div>
            {history?.configured === false && (
              <p className="notice" role="alert">
                Email sending is not configured.
              </p>
            )}
            <form
              className="formFields"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {preview ? (
                <div className="notePreview">
                  <p>
                    To <strong>{preview.payload.to[0]}</strong>
                  </p>
                  <h3>{preview.payload.subject}</h3>
                  <p className="noteBody">{body.trim()}</p>
                  <p className="noteFooter">{preview.footer}</p>
                </div>
              ) : (
                <>
                  <label>
                    To
                    <input
                      name="to"
                      type="email"
                      list="note-emails"
                      autoComplete="off"
                      required
                      maxLength={254}
                      placeholder="Enter an email or choose a contact"
                      disabled={busy}
                      readOnly={!!original}
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                    <datalist id="note-emails">
                      {[...addresses].map(([email, name]) => (
                        <option key={email} value={email}>
                          {name}
                        </option>
                      ))}
                    </datalist>
                  </label>
                  <label>
                    Subject
                    <input
                      name="subject"
                      maxLength={180}
                      disabled={busy}
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="What’s this about?"
                    />
                  </label>
                  <label>
                    Message
                    <textarea
                      name="body"
                      required
                      maxLength={10000}
                      rows={8}
                      value={body}
                      disabled={busy}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Write your message here…"
                    />
                  </label>
                  <p className="noteHint">
                    We’ll add the business address and an unsubscribe link.
                  </p>
                </>
              )}
              {preview && (
                <label className="noteConsent">
                  <input
                    type="checkbox"
                    checked={allowed}
                    onChange={(e) => allow(e.target.checked)}
                    disabled={busy}
                    required
                  />
                  This person asked for a reply or agreed to receive this email.
                </label>
              )}
              {error && (
                <p className="notice" role="alert">
                  {error}
                </p>
              )}
              <div className="noteButtons">
                {preview ? (
                  <button
                    className="textLink"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPreview(undefined);
                      allow(false);
                      setError("");
                    }}
                  >
                    <ArrowLeft size={16} />
                    Edit
                  </button>
                ) : (
                  <button
                    className="textLink"
                    type="button"
                    disabled={busy || (!to && !subject && !body)}
                    onClick={() => reset()}
                  >
                    Clear
                  </button>
                )}
                <button
                  className="action"
                  type="submit"
                  disabled={
                    busy ||
                    history?.configured === false ||
                    (preview
                      ? !allowed
                      : !to.trim() || !subject.trim() || !body.trim())
                  }
                >
                  {preview ? (
                    <>
                      <Send size={16} />
                      {busy ? "Sending…" : "Send email"}
                    </>
                  ) : (
                    <>
                      {busy ? "Preparing…" : "Preview email"}
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
      <aside className="composeAside">
        <div className="senderBox">
          <h3>
            <UserRound size={18} /> Sender
          </h3>
          <p>{invitationSender}</p>
          <h4>Replies go to</h4>
          <p>{replyAddress}</p>
        </div>
        {original && (
          <div className="noteSource">
            <h3>Original request</h3>
            <p className="noteBody">{original.message}</p>
            <p className="noteHint">Only visible to you</p>
          </div>
        )}
        <div className="sendHistory">
          <h3>
            <Clock3 size={18} /> Recent emails
          </h3>
          {historyError ? (
            <p role="alert">
              Couldn’t load recent emails.{" "}
              <button className="textLink" onClick={() => update((i) => i + 1)}>
                Retry
              </button>
            </p>
          ) : !history ? (
            <p>Loading…</p>
          ) : !history.recent.length ? (
            <p>Your email activity will appear here.</p>
          ) : (
            <>
              <p>
                Accepted means Resend received the email for sending. Inbox
                delivery is unconfirmed.
              </p>
              <ul>
                {history.recent.map((r, i) => (
                  <li key={r.created_at + i}>
                    <strong>{r.email}</strong>
                    <div>
                      <time dateTime={r.created_at}>
                        {new Date(r.created_at).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                      <span data-state={r.status}>{labels[r.status]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </aside>
    </section>
  );
}
