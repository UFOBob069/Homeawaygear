"use client";
import Link from "next/link";

import { useState, useEffect, useRef } from "react";
import {
  Heart,
  Menu,
  CircleUserRound,
  MapPin,
  MessagesSquare,
  Handshake,
  ArrowRight,
  Store,
} from "lucide-react";
import { useAuth } from "@/lib/hooks";
import { Modal } from "@/components/ui/Modal";
export function Logo() {
  return (
    <Link className="brand" href="/" aria-label="HomeAwayGear home">
      <img alt="" width="44" height="42" src="/mark.svg" />
      <span>
        HomeAway<span>Gear</span>
      </span>
    </Link>
  );
}
export function Navbar({
  saved,
  onSaved,
  onExplore,
  hosting,
}: {
  saved?: boolean;
  onSaved?: () => void;
  onExplore?: () => void;
  hosting?: boolean;
}) {
  const [how, setHow] = useState(false),
    [menu, setMenu] = useState(false);
  const { user } = useAuth();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("click", dismiss);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", dismiss);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  const explore = onExplore ? (
    <button onClick={onExplore} className={!saved ? "current" : ""}>
      Explore gear
    </button>
  ) : (
    <Link href="/">Explore gear</Link>
  );
  const heart = (
    <>
      <Heart size={19} fill={saved ? "currentColor" : "none"} />{" "}
      <span>Saved</span>
    </>
  );
  return (
    <header className="mast">
      <div className="wrap nav">
        <Logo />
        <nav>
          {explore}
          <button onClick={() => setHow(true)}>How it works</button>
        </nav>
        <div className="navEnd">
          {onSaved ? (
            <button
              className={"saved " + (saved ? "on" : "")}
              aria-label="Saved gear"
              onClick={onSaved}
            >
              {heart}
            </button>
          ) : (
            <Link aria-label="Saved gear" className="saved" href="/?saved=1">
              {heart}
            </Link>
          )}
          {hosting && !user ? (
            <Link className="hostLink" href="/login">
              Log in
            </Link>
          ) : (
            <Link className="hostLink" href={user ? "/dashboard" : "/hosts"}>
              <Store size={18} />
              {user ? "Dashboard" : "List your gear"}
            </Link>
          )}
          <div ref={box} className="relative">
            <button
              className="account"
              aria-label="Account menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu size={19} />
              <CircleUserRound size={27} />
            </button>
            {menu && (
              <div className="navMenu pop" onClick={() => setMenu(false)}>
                {user ? (
                  <Link href="/dashboard">Supplier dashboard</Link>
                ) : (
                  <>
                    <Link href="/login">Log in</Link>
                    <Link href="/signup">Create supplier account</Link>
                  </>
                )}
                <Link href="/hosts">Supplier plans</Link>
                <Link href="/earnings">Earnings calculator</Link>
                <Link href="/rentals">Rental guides</Link>
                <Link href="/about">About HomeAwayGear</Link>
                <button onClick={() => setHow(true)}>How it works</button>
                <Link href="/">Explore gear</Link>
              </div>
            )}
          </div>
        </div>
      </div>
      {how && (
        <Modal onClose={() => setHow(false)} label="How it works">
          <div className="pad">
            <h2>How it works</h2>
            {(
              [
                [
                  MapPin,
                  "Find your gear",
                  "Search by destination and item. Add your trip dates to exclude dates suppliers have blocked.",
                ],
                [
                  MessagesSquare,
                  "Talk to a local supplier",
                  "Confirm availability, the total cost and any deposit directly with the supplier.",
                ],
                [
                  Handshake,
                  "Meet up or get delivery",
                  "Agree on pickup, delivery and returns. Pay the supplier directly. HomeAwayGear lists gear and never handles rental money or guarantees bookings.",
                ],
              ] as const
            ).map(([Icon, title, copy]) => (
              <div key={String(title)} className="howRow">
                <Icon />
                <div>
                  <b>{String(title)}</b>
                  <p>{String(copy)}</p>
                </div>
              </div>
            ))}
            <Link
              className="action"
              href="/hosts"
              onClick={() => setHow(false)}
            >
              See supplier plans <ArrowRight size={17} />
            </Link>
          </div>
        </Modal>
      )}
    </header>
  );
}
