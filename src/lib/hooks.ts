// ============================================================
// React hooks for Firebase auth state and provider data
// ============================================================

"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { pgBackend, useDashboard } from "./pg-client";
import { auth, db } from "./firebase";
import { Provider, ProviderItem, Lead } from "@/types";

/** Subscribe to Firebase auth state */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  return { user, loading };
}

/** Fetch the provider document owned by the current user */
export function useProvider(uid: string | undefined) {
  const pg = useDashboard(uid);
  const [result, setResult] = useState<{
    uid: string;
    profile: Provider | null;
    error?: boolean;
  }>();
  useEffect(() => {
    if (pgBackend || !uid) return;
    const q = query(collection(db, "providers"), where("uid", "==", uid));
    return onSnapshot(
      q,
      (snap) => {
        const d = snap.docs[0];
        setResult({
          uid,
          profile: d ? ({ ...d.data(), id: d.id } as Provider) : null,
        });
      },
      () => setResult({ uid, profile: null, error: true }),
    );
  }, [uid]);
  return {
    provider: pgBackend
      ? (pg.data?.provider ?? null)
      : result?.uid === uid
        ? result?.profile || null
        : null,
    loading: pgBackend ? pg.loading : !!uid && result?.uid !== uid,
    error: pgBackend ? pg.error : result?.uid === uid && result?.error,
  };
}

/** Fetch items for a specific provider */
export function useProviderItems(providerId: string | undefined) {
  const [items, setItems] = useState<ProviderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (pgBackend) return;
    if (!providerId) {
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "providerItems"),
      where("providerId", "==", providerId),
    );
    const unsub = onSnapshot(q, (snap) => {
      setItems(
        snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProviderItem),
      );
      setLoading(false);
    });
    return unsub;
  }, [providerId]);

  const pg = useDashboard(providerId);
  return pgBackend
    ? { items: pg.data?.items || [], loading: pg.loading }
    : { items, loading };
}

/** Fetch leads for a specific provider */
export function useLeads(providerId: string | undefined) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (pgBackend) return;
    if (!providerId) {
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "leads"),
      where("providerId", "==", providerId),
    );
    const unsub = onSnapshot(q, (snap) => {
      setLeads(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Lead));
      setLoading(false);
    });
    return unsub;
  }, [providerId]);

  const pg = useDashboard(providerId);
  return pgBackend
    ? { leads: pg.data?.leads || [], loading: pg.loading }
    : { leads, loading };
}
