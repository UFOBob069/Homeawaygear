"use client";
import { useState } from "react";
import { Upload } from "lucide-react";
import { track } from "@/lib/analytics";
import { Modal } from "./ui/Modal";
import { CATEGORIES } from "@/types";
import { parseInventory, template } from "@/lib/import";
import { hostRequest } from "@/lib/host-client";
import toast from "react-hot-toast";
export function Bulk({
  remaining,
  live,
  first = false,
}: {
  remaining: number;
  live: boolean;
  first?: boolean;
}) {
  const [open, set] = useState(false),
    [data, rows] = useState<ReturnType<typeof parseInventory>>([]),
    [error, err] = useState(""),
    [busy, wait] = useState(false);
  function close() {
    if (!busy) {
      set(false);
      rows([]);
      err("");
    }
  }
  return (
    <>
      <button type="button" className="textLink" onClick={() => set(true)}>
        <Upload size={17} /> Import CSV
      </button>
      {open && (
        <Modal label="Import gear" onClose={close}>
          <div className="pad launchPanel">
            <h2>Import your gear</h2>
            <p>
              Add up to {Math.min(100, remaining)} new types at a time. Use one
              row per type and leave the rate empty for a quote. Add photos
              after import.
            </p>
            <a
              download="HomeAwayGear-template.csv"
              className="textLink"
              href={
                "data:text/csv;charset=utf-8," + encodeURIComponent(template)
              }
            >
              Download CSV template
            </a>
            <details>
              <summary>Accepted categories</summary>
              {CATEGORIES.join(" · ")}
            </details>
            <input
              aria-label="Choose inventory CSV"
              className="max-w-full"
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                err("");
                rows([]);
                if (f)
                  try {
                    if (f.size > 300000)
                      throw Error("Choose a file under 300 KB.");
                    const values = parseInventory(await f.text());
                    if (values.length > remaining)
                      throw Error(
                        "This import exceeds your plan. You can add " +
                          remaining +
                          " more types.",
                      );
                    rows(values);
                  } catch (e) {
                    err((e as Error).message);
                  }
              }}
            />
            {data.length > 0 && (
              <>
                <div className="csvRows">
                  {data.map((r, i) => (
                    <p key={i}>
                      {r.quantity} × {r.name} ·{" "}
                      {r.dailyPrice === null
                        ? "Quote"
                        : "$" + r.dailyPrice + "/day"}
                    </p>
                  ))}
                </div>
                <p>
                  {live
                    ? "These items will be public immediately."
                    : "These drafts will stay private."}
                </p>
                <button
                  type="button"
                  className="action"
                  disabled={busy}
                  onClick={async () => {
                    wait(true);
                    try {
                      await hostRequest("import", data);
                      if (first) track("first_item");
                      toast.success("Inventory imported");
                      close();
                    } catch (e) {
                      err((e as Error).message);
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  {busy ? "Importing…" : "Import " + data.length + " types"}
                </button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
