import { Policy } from "@/components/Policy";
export const metadata = {
  title: "Host Agreement | HomeAwayGear",
  alternates: { canonical: "/supplier-agreement" },
};
export default function Suppliers() {
  return (
    <Policy
      title="Host Agreement"
      intro="When you offer gear on HomeAwayGear, you agree to these host terms with Eagan Digital LLC, in addition to the Terms of Use. You run your own rental business and contract directly with each traveler."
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
          "You can draft up to five gear types for free. Paid publication costs $5 per month for up to five types, $10 for up to 15 or $20 for unlimited types, in US dollars plus applicable tax. One listing represents one type regardless of unit quantity. Eagan Digital LLC takes no commission on rental payments.",
          "When you confirm a paid subscription through Stripe, you authorize monthly charges to your chosen payment method until you cancel. Billing starts at checkout, even if you receive no inquiries or later remove your gear. Price changes will be communicated in advance where required.",
        ],
        [
          "Founding invitations",
          "Up to 100 invited new hosts may each activate one 90-day listing period for the plan named in their invitation. Invitations expire after 30 days and cannot be transferred. No card is required. Time starts on activation. There is no automatic conversion to a paid plan. Starting a subscription early ends the free period and begins paid billing immediately. After the free period, your inventory stays saved privately unless you subscribe.",
        ],
        [
          "Changes, cancellation and refunds",
          "Go to Dashboard, Billing, then Manage billing in Stripe to change plans or cancel. Changes take effect immediately with prorated adjustments on your next invoice. A downgrade keeps your oldest listings visible within the new limit. Cancellation stops renewal and normally keeps access through the paid period. Deleting listings or hiding a storefront does not cancel billing.",
          "If a payment fails we may hide the storefront until resolved. Contact support about billing errors or a refund request. Partial-month refunds are not automatic. We honor applicable statutory rights. Travelers should direct rental refund requests to the host.",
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
