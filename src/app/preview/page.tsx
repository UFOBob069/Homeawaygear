"use client";
import { useAuth } from "@/lib/hooks";
import { useEffect, useState } from "react";
import type { Host, Rental } from "@/lib/directory";
import Directory from "@/components/Directory";
import Link from "next/link";
export default function Preview() {
  const { user, loading } = useAuth(),
    [data, set] = useState<{ host: Host; rentals: Rental[] }>(),
    [error, err] = useState(false);
  useEffect(() => {
    if (!user) return;
    let active = true;
    user
      .getIdToken()
      .then((t) =>
        fetch("/api/preview", {
          headers: { Authorization: "Bearer " + t },
          cache: "no-store",
        }),
      )
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active) err(true);
      });
    return () => {
      active = false;
    };
  }, [user]);
  if (loading) return <p className="pad">Loading preview…</p>;
  if (error || !user)
    return (
      <p className="pad">
        <Link href="/dashboard">
          Sign in and complete your storefront to preview it.
        </Link>
      </p>
    );
  return (
    <>
      <div className="previewNote">
        Private preview · Contact is disabled{" "}
        <Link href="/dashboard/items">Edit gear</Link>{" "}
        <Link href="/dashboard/billing">Publishing options</Link>
      </div>
      {data && <Directory {...data} demo preview />}
    </>
  );
}
