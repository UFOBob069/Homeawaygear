import Link from "next/link";
export default function Missing() {
  return (
    <main className="empty">
      <h1>This page isn’t available.</h1>
      <Link className="action" href="/">
        Explore gear
      </Link>
    </main>
  );
}
