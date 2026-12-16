import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { RequestInvitation } from "./request";
import "./invite.css";
import { MessagesSquare, Store, BadgePercent } from "lucide-react";
import Link from "next/link";
export const metadata = {
  title: "Request a supplier invitation | HomeAwayGear",
  robots: { index: false, follow: false },
};
export default function Invite() {
  return (
    <>
      <Navbar hosting />
      <main className="wrap invitePage">
        <div>
          <div className="inviteKicker">
            <Store size={18} /> Local rental suppliers
          </div>
          <h1>Put your gear on the map.</h1>
          <p>
            Keep 100% of each rental. Travelers find your gear and contact you
            directly.
          </p>
          <ul>
            <li>
              <Store /> Your own shareable storefront
            </li>
            <li>
              <BadgePercent /> Set your own prices and policies
            </li>
            <li>
              <MessagesSquare /> Arrange pickup, delivery and payment your way
            </li>
          </ul>
          <Link className="textLink" href="/p/sun-coast">
            Explore a sample shop →
          </Link>
        </div>
        <RequestInvitation />
      </main>
      <Footer />
    </>
  );
}
