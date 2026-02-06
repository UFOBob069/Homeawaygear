"use client";

import Link from "next/link";
import { useAuth } from "@/lib/hooks";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button } from "../ui/Button";

export function Navbar() {
  const { user, loading } = useAuth();

  return (
    <nav className="border-b bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-bold text-emerald-600">HomeAwayGear</span>
        </Link>

        <div className="flex items-center gap-4">
          <Link href="/search" className="text-sm text-gray-600 hover:text-gray-900">
            Find Gear
          </Link>
          {!loading && (
            <>
              {user ? (
                <>
                  <Link href="/dashboard">
                    <Button variant="outline" size="sm">Dashboard</Button>
                  </Link>
                  <button
                    onClick={() => signOut(auth)}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login">
                    <Button variant="outline" size="sm">Log in</Button>
                  </Link>
                  <Link href="/signup">
                    <Button size="sm">List Your Gear</Button>
                  </Link>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
