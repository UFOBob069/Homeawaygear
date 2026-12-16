import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Plans } from "@/components/Plans";
import { AccountForm } from "@/components/Account";
import { ArrowUpRight, Store } from "lucide-react";
import "./hosts.css";
export const metadata = {
  title: "Rent out your gear to travelers | HomeAwayGear",
  alternates: { canonical: "/hosts" },
  description:
    "Create a local gear rental storefront. Set your rates, offer pickup or delivery and keep 100% of each rental. Monthly listing plans start at $5.",
};
export default function Hosts() {
  return (
    <>
      <Navbar hosting />
      <main>
        <section className="hostHero">
          <div className="wrap">
            <div className="hostPitch">
              <div className="hostBadge">
                <Store size={18} /> For local hosts
              </div>
              <h1>
                Rent out your gear.
                <br />
                <span>Keep every dollar.</span>
              </h1>
              <p>
                Set your rates and get paid directly by travelers. We take{" "}
                <b>0% commission</b> on rentals.
              </p>
              <Link className="compareLink" href="/earnings">
                Calculate your earnings <ArrowUpRight size={18} />
              </Link>
              <div className="mt-3">
                <Link className="compareLink" href="/p/sun-coast">
                  See an example storefront <ArrowUpRight size={18} />
                </Link>
              </div>
            </div>
            <div className="hostCard" id="start">
              <h2>Start your storefront</h2>
              <p>
                No card needed. Publish from <a href="#plans">$5/month</a>.
              </p>
              <AccountForm signup embedded />
              {process.env.NEXT_PUBLIC_HOST_BILLING !== "enabled" && (
                <small>
                  Early access · Drafts are private until paid publishing opens.
                </small>
              )}
            </div>
          </div>
        </section>
        <section className="hostSteps wrap" aria-label="How hosting works">
          {[
            [
              "bike",
              "List what you own",
              "Add a bike, a crib or a whole fleet. Set your own daily rate or offer a quote.",
            ],
            [
              "beach",
              "Get found by travelers",
              "Travelers find you by city, ZIP or map and message you privately.",
            ],
            [
              "cooler",
              "Arrange the handoff",
              "Agree on pickup or delivery, collect payment and keep the rental income.",
            ],
          ].map(([icon, title, body]) => (
            <div key={title}>
              <img
                src={"/categories/" + icon + ".webp"}
                alt=""
                width="68"
                height="68"
              />
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </div>
          ))}
        </section>
        <section className="wrap founders">
          <div>
            <span className="eyebrow">Founding hosts · 100 places</span>
            <h2>List free for 90 days</h2>
            <p>
              By invitation for new hosts. Your 90 days start when you publish.
              No card or automatic renewal. Keep your drafts if you decide to
              stop.
            </p>
            <Link className="action" href="/support?kind=founding">
              Request an invitation
            </Link>
          </div>
          <div>
            <span className="eyebrow">Free setup help</span>
            <h2>Already rent out gear?</h2>
            <p>
              Import a CSV in your dashboard or share your website and we’ll
              help you set up your inventory.
            </p>
            <Link className="textLink" href="/support?kind=setup">
              Get setup help <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>
        <div id="plans" className="wrap pricing">
          <h2>One monthly listing fee</h2>
          <p>
            Three identical car seats count as one gear type. Add a crib and a
            stroller and you’re at three.
          </p>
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
              <summary>Can I try it for free?</summary>
              <p>
                Create an account and save up to five gear types privately. You
                only pay when you choose a paid plan to publish. A listing
                subscription renews monthly, even in months without rentals.
              </p>
            </details>
            <details>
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
                Change plans anytime in Billing. Changes take effect right away.
                Your next invoice reflects the time you spent on each plan. If
                you downgrade, your oldest listings stay visible up to the new
                limit. The rest stay saved privately. If you cancel, your
                storefront stays online through the end of your paid month.
              </p>
            </details>
          </div>
          <a className="action" href="#start">
            Get started for free
          </a>
        </div>
      </main>
      <Footer />
    </>
  );
}
