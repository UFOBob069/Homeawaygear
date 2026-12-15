"use client";
import { useEffect, useState } from "react";
import { Timestamp } from "firebase/firestore";
import { auth } from "./firebase";
import type { Lead, Provider, ProviderItem } from "@/types";
type Data = { provider: Provider | null; items: ProviderItem[]; leads: Lead[] };
export const pgBackend =
  process.env.NEXT_PUBLIC_DIRECTORY_BACKEND === "supabase";
let pending: { uid: string; value: Promise<Data> } | undefined;
export function refreshDashboard() {
  pending = undefined;
  window.dispatchEvent(new Event("hag-dashboard"));
}
async function read(uid: string): Promise<Data> {
  const user = auth.currentUser;
  if (user?.uid !== uid) throw new Error("Please sign in again");
  const response = await fetch("/api/dashboard", {
    headers: { Authorization: "Bearer " + (await user.getIdToken()) },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Unable to load dashboard");
  return JSON.parse(await response.text(), (k, v) =>
    ["createdAt", "updatedAt"].includes(k) && typeof v === "number"
      ? Timestamp.fromMillis(v)
      : v,
  );
}
function load(uid: string) {
  if (pending?.uid !== uid) {
    const value = read(uid).finally(() => {
      if (pending?.value === value) pending = undefined;
    });
    pending = { uid, value };
  }
  return pending.value;
}
export function useDashboard(uid?: string) {
  const [result, setResult] = useState<{
    uid: string;
    data?: Data;
    error?: boolean;
  }>();
  useEffect(() => {
    if (!pgBackend || !uid) return;
    let version = 0;
    function update() {
      const attempt = ++version;
      load(uid!).then(
        (data) => {
          if (attempt === version) setResult({ uid: uid!, data });
        },
        () => {
          if (attempt === version) setResult({ uid: uid!, error: true });
        },
      );
    }
    update();
    const timer = setInterval(
      () => {
        if (!document.hidden) update();
      },
      location.pathname.endsWith("/billing") ? 7000 : 45000,
    );
    window.addEventListener("hag-dashboard", update);
    window.addEventListener("focus", update);
    return () => {
      version++;
      clearInterval(timer);
      window.removeEventListener("hag-dashboard", update);
      window.removeEventListener("focus", update);
    };
  }, [uid]);
  const fresh = result?.uid === uid;
  return {
    data: fresh ? result?.data : undefined,
    loading: !!uid && !fresh,
    error: fresh && !!result?.error,
  };
}
