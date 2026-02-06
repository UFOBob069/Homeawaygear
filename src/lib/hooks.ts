// ============================================================
// React hooks for Firebase auth state and provider data
// ============================================================

"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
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
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, "providers"), where("uid", "==", uid));
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        const d = snap.docs[0];
        setProvider({ id: d.id, ...d.data() } as Provider);
      } else {
        setProvider(null);
      }
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { provider, loading };
}

/** Fetch items for a specific provider */
export function useProviderItems(providerId: string | undefined) {
  const [items, setItems] = useState<ProviderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!providerId) {
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "providerItems"),
      where("providerId", "==", providerId)
    );
    const unsub = onSnapshot(q, (snap) => {
      setItems(
        snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProviderItem))
      );
      setLoading(false);
    });
    return unsub;
  }, [providerId]);

  return { items, loading };
}

/** Fetch leads for a specific provider */
export function useLeads(providerId: string | undefined) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!providerId) {
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "leads"),
      where("providerId", "==", providerId)
    );
    const unsub = onSnapshot(q, (snap) => {
      setLeads(
        snap.docs.map((d) => ({ id: d.id, ...d.data() } as Lead))
      );
      setLoading(false);
    });
    return unsub;
  }, [providerId]);

  return { leads, loading };
}
