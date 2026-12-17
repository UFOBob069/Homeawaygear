import { pageMeta } from "@/lib/seo";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import Calculator from "./Calculator";
export const metadata = pageMeta(
  "/earnings",
  "Supplier earnings calculator | HomeAwayGear",
  "Compare the cost of listing your gear on HomeAwayGear with percentage-based fees. See how much rental income you could keep.",
  { supplier: true },
);
export default function Earnings() {
  return (
    <>
      <Navbar />
      <main className="earnings">
        <div className="wrap">
          <div className="earnIntro">
            <img src="/categories/all.webp" alt="" width="78" height="78" />
            <h1>
              How much would <span>you keep?</span>
            </h1>
            <p>Compare monthly platform fees for the same rental income.</p>
          </div>
          <Calculator />
          <section className="earnNotes">
            <h2>What the comparison includes</h2>
            <p>
              We subtract a monthly listing fee or a percentage of rental
              revenue. For annual plans, we divide the upfront price by 12 to
              show the average monthly cost. You arrange rentals and collect
              payments directly on HomeAwayGear. Other platforms may include
              services such as payment processing, support or protection.
            </p>
            <p>
              <a href="https://www.babyquip.com/signup">BabyQuip</a> lists a 22%
              share of rental and delivery fees.{" "}
              <a href="https://friendwitha.com/providers-photo/">FriendWithA</a>{" "}
              generally lists a 10% service fee and charges separately for
              property coverage. Rates checked December 14, 2026.
            </p>
            <p>
              Illustration in USD for one month. Excludes delivery, tips, setup
              fees, payment processing, taxes, coverage, operating costs and
              differences in booking volume. You pay the listing fee even in
              months with no rentals.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
