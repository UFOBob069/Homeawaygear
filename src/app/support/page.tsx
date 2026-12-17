import { pageMeta } from "@/lib/seo";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SupportForm } from "./SupportForm";
export const metadata = pageMeta(
  "/support",
  "Contact HomeAwayGear | Support",
  "Get help with a rental listing, ask a billing question, report a concern or contact the HomeAwayGear team about privacy.",
  {},
);
export default async function Help({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; listing?: string }>;
}) {
  const { kind, listing } = await searchParams;
  return (
    <>
      <Navbar />
      <main className="wrap helpPage">
        <section>
          <p className="eyebrow">HomeAwayGear support</p>
          <h1>How can we help?</h1>
          <p>
            Get help with your storefront, ask about billing or report a listing
            to Eagan Digital LLC.
          </p>
          <a className="textLink" href="mailto:david@homeawaygear.com">
            david@homeawaygear.com
          </a>
          <p>For a rental change or refund, contact the supplier directly.</p>
        </section>
        <SupportForm initial={kind || ""} listing={listing || ""} />
      </main>
      <Footer />
    </>
  );
}
