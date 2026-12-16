"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  AudioLines,
  Backpack,
  CalendarDays,
  MapPin,
  Mic,
  Search,
  Square,
} from "lucide-react";
import type { Filters, Rental } from "@/lib/directory";
import { startVoice } from "@/lib/voice";
import { Modal } from "./ui/Modal";

const examples = [
  "Two beach chairs in San Diego this weekend",
  "A stroller delivered in Orlando tomorrow",
];
type Parser = typeof import("@/lib/trip-search").understandTrip;
const displayDate = (date: string) => format(parseISO(date), "MMM d");

export function SpeakSearch({
  rentals,
  apply,
}: {
  rentals: Rental[];
  apply: (next: Filters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [mic, setMic] = useState<"idle" | "starting" | "listening">("idle");
  const listening = mic !== "idle";
  const [hint, setHint] = useState("");
  const [parser, setParser] = useState<Parser>();
  const [loadError, setLoadError] = useState(false);
  const [correction, setCorrection] = useState<Filters>();
  const [editing, setEditing] = useState(false);
  const voice = useRef<ReturnType<typeof startVoice>>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const submitWhenReady = useRef(false);

  useEffect(() => {
    if (!open || parser) return;
    let ignore = false;
    import("@/lib/trip-search")
      .then(({ understandTrip }) => {
        if (!ignore) setParser(() => understandTrip);
      })
      .catch(() => {
        if (!ignore) setLoadError(true);
      });
    return () => {
      ignore = true;
    };
  }, [open, parser]);
  const parsed = useMemo(() => {
    if (!parser || !text.trim()) return;
    try {
      return parser(text, rentals);
    } catch {
      return null;
    }
  }, [parser, rentals, text]);
  const result = correction ?? parsed;
  const failed = loadError || parsed === null;
  useEffect(() => {
    if (open && parser && submitWhenReady.current) {
      submitWhenReady.current = false;
      form.current?.requestSubmit();
    }
  }, [open, parser]);
  useEffect(() => () => voice.current?.abort(), []);

  function cancelVoice() {
    voice.current?.abort();
    voice.current = undefined;
    setMic("idle");
  }
  function update(value: string) {
    submitWhenReady.current = false;
    setText(value.slice(0, 260));
    setEditing(false);
    setCorrection(undefined);
  }
  function close() {
    cancelVoice();
    setOpen(false);
  }
  function listen() {
    cancelVoice();
    setHint("");
    setMic("starting");
    voice.current = startVoice(
      window,
      () => setMic("listening"),
      update,
      (message) => {
        setMic("idle");
        setHint(message);
      },
    );
  }
  function launch() {
    update("");
    setLoadError(false);
    setOpen(true);
    listen();
  }
  function fill(value: string) {
    cancelVoice();
    update(value);
    setHint("");
  }
  function edit(key: keyof Filters, value: string) {
    if (!result) return;
    setCorrection({
      ...result,
      [key]: value,
      ...(key === "from" && (!value || result.to < value) ? { to: value } : {}),
    });
  }
  const ready =
    result &&
    !!(
      result.what.trim() ||
      result.where.trim() ||
      result.from ||
      result.method ||
      result.max ||
      result.min ||
      result.quantity
    );
  const invalidDates =
    !!result?.from && result.from < format(new Date(), "yyyy-MM-dd");
  const submit = () => {
    if (!ready || invalidDates || failed) return;
    close();
    apply({ ...result, where: result.where.trim(), what: result.what.trim() });
  };
  return (
    <>
      <button
        type="button"
        className="speakLaunch"
        aria-haspopup="dialog"
        onClick={launch}
      >
        <Mic size={17} strokeWidth={2.4} /> Speak to me{" "}
        <AudioLines size={18} aria-hidden="true" />
      </button>
      {open && (
        <Modal label="Speak or type your search" onClose={close}>
          <form
            ref={form}
            className="pad spoken"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <h2>What, where &amp; when?</h2>
            <div className="spokenHint" role="status">
              {mic === "starting"
                ? "Starting the mic… You can also type below."
                : listening
                  ? "Listening… tell me about your trip."
                  : hint || "Say or type what you need in one sentence."}
            </div>
            <div className={"spokenInput" + (listening ? " listening" : "")}>
              <textarea
                aria-label="Describe your gear search"
                enterKeyHint="search"
                rows={3}
                value={text}
                maxLength={260}
                placeholder={"Try “" + examples[0] + "”"}
                onFocus={() => {
                  cancelVoice();
                  setHint("");
                }}
                onChange={(e) => fill(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    if (!parser && text.trim()) submitWhenReady.current = true;
                    else form.current?.requestSubmit();
                  }
                }}
              />
              <button
                type="button"
                className="spokenMic"
                aria-label={listening ? "Stop listening" : "Start listening"}
                onClick={() => {
                  if (mic === "starting") cancelVoice();
                  else if (listening) {
                    voice.current?.stop();
                  } else listen();
                }}
              >
                {listening ? (
                  <Square size={16} fill="currentColor" />
                ) : (
                  <Mic size={23} />
                )}
              </button>
            </div>
            {failed ? (
              <div className="spokenHint" role="alert">
                Search couldn’t load. Close this window and use the regular
                search bar.
              </div>
            ) : !text.trim() && !editing ? (
              <div className="spokenExamples">
                <b>Try an example</b>
                {examples.map((example) => (
                  <button
                    type="button"
                    key={example}
                    onClick={() => fill(example)}
                  >
                    <Search size={15} />
                    {example}
                  </button>
                ))}
              </div>
            ) : !parser ? (
              <div role="status" className="spokenHint">
                Reading your request…
              </div>
            ) : (
              result && (
                <>
                  <div className="spokenReview">
                    <strong>Your search</strong>
                    <button
                      type="button"
                      onClick={() => {
                        if (editing && !form.current?.reportValidity()) return;
                        cancelVoice();
                        setEditing(!editing);
                      }}
                    >
                      {editing ? "Done" : "Edit"}
                    </button>
                  </div>
                  {editing ? (
                    <div className="spokenFields">
                      <label>
                        What
                        <input
                          value={result.what}
                          onChange={(e) => edit("what", e.target.value)}
                        />
                      </label>
                      <label>
                        Where
                        <input
                          value={result.where}
                          onChange={(e) => edit("where", e.target.value)}
                        />
                      </label>
                      <label>
                        From
                        <input
                          type="date"
                          min={format(new Date(), "yyyy-MM-dd")}
                          value={result.from}
                          onChange={(e) => edit("from", e.target.value)}
                        />
                      </label>
                      <label>
                        Until
                        <input
                          type="date"
                          min={result.from}
                          disabled={!result.from}
                          value={result.to}
                          onChange={(e) => edit("to", e.target.value)}
                        />
                      </label>
                      <label>
                        Quantity
                        <input
                          type="number"
                          min="1"
                          placeholder="Any"
                          value={result.quantity}
                          onChange={(e) => edit("quantity", e.target.value)}
                        />
                      </label>
                      <label>
                        Handoff
                        <select
                          value={result.method}
                          onChange={(e) => edit("method", e.target.value)}
                        >
                          <option value="">Either</option>
                          <option value="delivery">Delivery</option>
                          <option value="pickup">Pickup</option>
                        </select>
                      </label>
                      {(parsed?.min || parsed?.max) && (
                        <>
                          <label>
                            Min. per day ($)
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={result.min}
                              onChange={(e) => edit("min", e.target.value)}
                            />
                          </label>
                          <label>
                            Max. per day ($)
                            <input
                              type="number"
                              min={result.min || "0"}
                              step="0.01"
                              value={result.max}
                              onChange={(e) => edit("max", e.target.value)}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="spokenPreview" aria-live="polite">
                      <div>
                        <Backpack /> <span>What</span>
                        <strong>
                          {result.quantity && result.quantity + " × "}
                          {result.what || "Any gear"}
                        </strong>
                      </div>
                      <div>
                        <MapPin /> <span>Where</span>
                        <strong>{result.where || "Anywhere"}</strong>
                      </div>
                      <div>
                        <CalendarDays /> <span>When</span>
                        <strong>
                          {result.from
                            ? displayDate(result.from) +
                              (result.to && result.from !== result.to
                                ? " – " + displayDate(result.to)
                                : "")
                            : "Any dates"}
                        </strong>
                      </div>
                      {(result.method || result.min || result.max) && (
                        <small>
                          {[
                            result.method === "delivery"
                              ? "Delivery"
                              : result.method
                                ? "Pickup"
                                : "",
                            result.min && "From $" + result.min + "/day",
                            result.max && "Up to $" + result.max + "/day",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                    </div>
                  )}
                  {!ready && (
                    <div className="spokenHint">
                      Add an item, a place or a date to search.
                    </div>
                  )}
                  {invalidDates && (
                    <div role="alert">Choose a date today or later.</div>
                  )}
                </>
              )
            )}
            {(!!text.trim() || editing) && (
              <button
                className="action spokenGo"
                disabled={!ready || invalidDates || failed}
              >
                <Search size={18} />
                Find gear
              </button>
            )}
            <small className="speechNote">
              Your browser handles voice transcription. HomeAwayGear doesn’t
              store recordings.
            </small>
          </form>
        </Modal>
      )}
    </>
  );
}
