import Link from "next/link";
import { Logo } from "./Navbar";
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <Logo />
        <span>© {new Date().getFullYear()} HomeAwayGear</span>
        <Link href="/hosts">List your gear</Link>
        <Link href="/earnings">Earnings calculator</Link>
        <Link href="/login">Host login</Link>
      </div>
    </footer>
  );
}
