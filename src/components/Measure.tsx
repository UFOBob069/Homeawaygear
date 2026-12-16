"use client";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { observe, consent } from "@/lib/analytics";
import Link from "next/link";
export function Measure() {
  const path = usePathname();
  const [ask, set] = useState(false);
  useEffect(() => {
    function show() {
      set(true);
    }
    window.addEventListener("privacy-choice", show);
    try {
      if (
        !localStorage.getItem("hag-measure") &&
        !(navigator as Navigator & { globalPrivacyControl?: boolean })
          .globalPrivacyControl
      )
        set(true);
      observe(path);
    } catch {}
    return () => window.removeEventListener("privacy-choice", show);
  }, [path]);
  function choose(yes: boolean) {
    set(false);
    try {
      const before = consent();
      localStorage.setItem("hag-measure", yes ? "yes" : "no");
      if (!yes) {
        sessionStorage.removeItem("hag-campaign");
        if (before) {
          for (const piece of document.cookie.split(";")) {
            const key = piece.split("=")[0].trim();
            if (/^_ga($|_)/.test(key))
              for (const domain of ["", ";domain=homeawaygear.com"])
                document.cookie = key + "=;Max-Age=0;path=/" + domain;
          }
          location.reload();
        }
      } else if (!before) observe(path);
    } catch {}
  }
  if (!ask || path === "/admin" || path === "/preview") return null;
  return (
    <aside className="consentBox" aria-label="Optional analytics">
      <p>
        Allow analytics to help improve the site?{" "}
        <Link href="/privacy">Privacy</Link>
      </p>
      <div>
        <button onClick={() => choose(false)}>No thanks</button>
        <button onClick={() => choose(true)}>Allow analytics</button>
      </div>
    </aside>
  );
}
export function Choices() {
  return (
    <button onClick={() => window.dispatchEvent(new Event("privacy-choice"))}>
      Cookie settings
    </button>
  );
}
