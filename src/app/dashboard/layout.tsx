"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth, useProvider } from "@/lib/hooks";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Logo } from "@/components/layout/Navbar";
import {
  LayoutDashboard,
  Store,
  Package,
  Inbox,
  CreditCard,
  LogOut,
} from "lucide-react";
const links = [
  ["", "Overview", LayoutDashboard],
  ["/storefront", "Storefront", Store],
  ["/items", "Gear", Package],
  ["/leads", "Inquiries", Inbox],
  ["/billing", "Billing", CreditCard],
] as const;
export default function Dashboard({ children }: { children: React.ReactNode }) {
  const router = useRouter(),
    path = usePathname(),
    { user, loading } = useAuth();
  const { provider, loading: checking, error } = useProvider(user?.uid);
  const setup = path === "/dashboard/onboarding";
  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!checking && !error && !provider && !setup)
      router.replace("/dashboard/onboarding");
    if (provider && setup) router.replace("/dashboard/items");
  }, [loading, user, checking, provider, error, setup, router]);
  return (
    <div className="dashboard">
      <div className="dashBar wrap">
        <Logo />
        <button onClick={() => signOut(auth)}>
          <LogOut size={17} />
          Sign out
        </button>
      </div>
      {provider && !setup && (
        <nav className="wrap">
          {links.map(([url, label, Icon]) => (
            <Link
              href={"/dashboard" + url}
              key={label}
              className={path === "/dashboard" + url ? "selected" : ""}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
      )}
      <main>
        {error ? (
          <p>Couldn’t load your profile. Refresh to try again.</p>
        ) : !user || checking || (!provider && !setup) ? (
          <p>Loading your dashboard…</p>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
