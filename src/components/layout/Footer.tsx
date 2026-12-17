import { Choices } from "@/components/Measure";
import Link from "next/link";
import { Logo } from "./Navbar";
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <Logo />
        <span>© {new Date().getFullYear()} Eagan Digital LLC</span>
        <Link href="/rentals">Rental guides</Link>
        <Link href="/about">About us</Link>
        <Link href="/hosts">List your gear</Link>
        <Link href="/earnings">Earnings calculator</Link>
        <Link href="/login">Supplier login</Link>
        <Link href="/support">Support</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/supplier-agreement">Supplier agreement</Link>
        <Link href="/privacy">Privacy</Link>
        <Choices />
      </div>
    </footer>
  );
}
