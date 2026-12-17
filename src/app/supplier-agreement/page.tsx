import { pageMeta } from "@/lib/seo";
import { Policy } from "@/components/Policy";
export const metadata = pageMeta(
  "/supplier-agreement",
  "Supplier Agreement | HomeAwayGear",
  "Review listing rules, payment terms and your responsibilities as an independent gear rental supplier on HomeAwayGear.",
  { supplier: true },
);
export default function Suppliers() {
  return (
    <Policy
      title="Supplier Agreement"
      effective="December 17, 2026"
      intro="When you offer gear on HomeAwayGear, you agree to these supplier terms with Eagan Digital LLC, in addition to the Terms of Use. You run your own rental business and contract directly with each traveler."
      sections={[
        [
          "Your storefront",
          "You must have the right to rent each item and permission to use all photos and descriptions. Keep your inventory, quantities, prices, availability, delivery areas and terms accurate. Use a working inquiry email and respond to travelers directly. A confirmed email establishes access to a mailbox only. We do not promise requests, rankings, bookings or revenue.",
        ],
        [
          "Equipment and safety",
          "Offer only lawful, suitable gear. Inspect, clean and maintain it, follow manufacturer instructions, track applicable recalls, and keep relevant condition and maintenance records. Do not offer stolen, counterfeit, expired, recalled or unsafe products. Remove any item with an uncertain safety history. Give renters applicable warnings, instructions and restrictions before handoff.",
          "For child restraints, cribs and other safety-sensitive products, confirm applicable standards, product history, service life and your ability to supply and support them safely. If unsure, do not list them. Respond promptly to incidents and notify us of any listing that could put someone at risk.",
        ],
        [
          "Your rental business",
          "You set rental prices and are responsible for identity checks, appropriate insurance, permits, local requirements, taxes, written agreements, deposits, delivery, setup, payment collection, disputes, refunds and returns. You have no authority to bind Eagan Digital LLC. We provide no rental insurance or coverage for injury, theft, damage or nonpayment.",
          "Use traveler contact details only to handle the inquiry and related rental, safeguard them and retain them only as needed. Do not add travelers to marketing lists without their permission.",
        ],
        [
          "Listing fees and renewals",
          "You can draft up to five gear types for free. Starter costs $5 per month or $50 per year for up to five types. Plus costs $10 per month or $100 per year for up to 15. Unlimited costs $20 per month or $200 per year. All prices are in US dollars plus applicable tax. One listing represents one type regardless of unit quantity. Eagan Digital LLC takes no commission on rental payments.",
          "By subscribing through Stripe, you authorize automatic monthly or yearly payments at the selected price until canceled. You pay for the full billing period upfront at checkout or when an eligible trial ends. Billing continues even without inquiries or if you remove your gear. Price changes will be communicated in advance where required.",
        ],
        [
          "Private promo codes",
          "An eligible first-time subscriber can apply one code to any monthly or annual plan that fits their inventory using the matching account and verified inquiry email. Codes expire 30 days after issue and cannot be transferred. Your 90-day trial starts when you complete Stripe checkout with a card. Nothing is due today. Unless you cancel before the trial ends, Stripe will charge the full monthly or annual price you selected plus applicable tax and renew your subscription at that frequency. A plan change in the Stripe portal keeps the original trial end date. The new price applies when the trial ends. Earlier card-free offers keep their original terms.",
        ],
        [
          "Changes, cancellation and refunds",
          "Go to Dashboard, Billing, then Manage billing in Stripe to cancel before renewal. Review the dates, prices and any prorated adjustments in Stripe before confirming a change. Contact support for changes unavailable in Stripe. A downgrade keeps your oldest listings visible within the new limit. Cancellation stops renewal and normally keeps access through the paid period. Deleting listings or hiding a storefront does not cancel billing.",
          "If a payment fails we may hide the storefront until resolved. Contact support about billing errors or a refund request. Partial-period refunds are not automatic. We honor applicable statutory rights. Travelers should direct rental refund requests to the supplier.",
        ],
        [
          "Claims and enforcement",
          "To the extent permitted by law, you agree to indemnify Eagan Digital LLC and its members, employees and agents for third-party claims, damages and reasonable costs to the extent caused by your listings, equipment, rental services, negligence, unlawful conduct or breach of this agreement. This excludes liability attributable to our own wrongdoing and anything the law prevents us from transferring.",
          "We may restrict unsafe or misleading listings and suspend storefronts for violations. You can contact us to contest a decision, correct a listing or obtain help with cancellation. Your responsibilities for existing rentals and claims survive removal of a listing.",
        ],
      ]}
    />
  );
}
