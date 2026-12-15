import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Plans } from "@/components/Plans";
export const metadata = { title: "List your gear | HomeAwayGear" };
export default function Hosts() {
  return (
    <>
      <Navbar />
      <main>
        <section className="hero forHosts">
          <div className="heroArt" />
          <div className="heroContent">
            <h1>
              Your gear. <span>Your earnings.</span>
            </h1>
            <p>
              Set your rates, arrange handoffs and get paid directly.
              <br />
              We take 0% of every rental.
            </p>
          </div>
        </section>
        <div className="wrap pricing">
          <h2>One monthly listing fee</h2>
          <p>
            Three identical car seats count as one gear type. Add a crib and a
            stroller and you’re at three.
          </p>
          {process.env.NEXT_PUBLIC_HOST_BILLING !== "enabled" && (
            <p className="notice">
              Early access is open. Set up your gear for free now. Paid
              publishing is coming soon.
            </p>
          )}
          <Plans />
          <p className="text-center mt-3">
            Prices exclude applicable tax.{" "}
            <Link href="/earnings" className="compareLink">
              Compare what you keep →
            </Link>
          </p>
          <div className="hostNotes">
            <h2>Hosting on HomeAwayGear</h2>
            <details open>
              <summary>What does the listing fee cover?</summary>
              <p>
                A public storefront, photos, a map pin, your handoff hours and
                an inquiry inbox. Travelers can send you a message without
                seeing your email. Reply by email when you’re ready. We don’t
                charge setup, booking or delivery fees.
              </p>
            </details>
            <details>
              <summary>Who handles bookings and payments?</summary>
              <p>
                You do. Confirm availability, agree on deposits and terms, and
                collect payment directly. You handle equipment condition,
                insurance, cancellations and returns. HomeAwayGear is a
                directory and doesn’t provide rental coverage.
              </p>
            </details>
            <details>
              <summary>Can I change plans or cancel?</summary>
              <p>
                Manage your subscription in Billing. If you move to a smaller
                plan, your oldest listings stay visible up to the new limit. The
                rest stay saved in your dashboard. At the end of a canceled
                subscription your storefront goes offline.
              </p>
            </details>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
