import { pageMeta } from "@/lib/seo";
import { Policy } from "@/components/Policy";
export const metadata = pageMeta(
  "/terms",
  "Terms of Use | HomeAwayGear",
  "Read the terms for using the HomeAwayGear directory and arranging rentals directly with independent suppliers.",
  {},
);
export default function Terms() {
  return (
    <Policy
      title="Terms of Use"
      intro="Eagan Digital LLC operates HomeAwayGear. These terms form an agreement between you and Eagan Digital LLC for use of the directory. The Supplier Agreement also applies if you list equipment."
      sections={[
        [
          "Who can use the site",
          "You must be at least 18 and able to enter a contract to create a storefront, submit inquiries or arrange rentals. If you act for a business, you confirm that you can bind it. Keep your account information accurate, protect your sign-in and report unauthorized access promptly.",
        ],
        [
          "What the directory does",
          "We list rental gear and help travelers contact independent suppliers. A listing, a verified email or a search result is not an endorsement, inspection or guarantee. Sample storefronts are illustrations and cannot accept requests. Dates, location estimates, equipment descriptions and availability may be incomplete or inaccurate.",
          "Eagan Digital LLC does not own, supply, deliver or maintain listed equipment. We do not act as a party, agent, broker, insurer or guarantor in a rental agreement. We collect fees for our listing service only.",
        ],
        [
          "Before you rent",
          "Confirm the supplier’s identity, item condition, suitability, price, taxes, fees, safety instructions, pickup arrangements, insurance, deposits, cancellation and return terms directly with the supplier. Never send payment card numbers or identification documents in a message. Contact the supplier directly for rental changes, refunds or disputes.",
          "Using rented equipment can involve serious risks, including injury and property damage. Follow manufacturer instructions and applicable laws. Do not use damaged, recalled, unsuitable equipment or items with an uncertain safety history. Seek qualified help when appropriate. You are responsible for supervising anyone using the equipment.",
        ],
        [
          "Fair use",
          "Do not misrepresent your identity, publish deceptive or unsafe listings, collect contact details in bulk, send spam, interfere with the service or use it for unlawful activity. You may use the directory to make legitimate rental inquiries. Respect other users’ content, privacy and intellectual property.",
        ],
        [
          "Content and reports",
          "You retain ownership of material you submit. You grant Eagan Digital LLC the nonexclusive rights necessary to store, format, display and transmit it to operate the service. Do not submit content you lack permission to use. We may investigate reports, remove content or restrict access for violations, suspected fraud, legal obligations or safety concerns. You can ask us to review a decision.",
        ],
        [
          "Responsibility and limits",
          "To the extent permitted by law, we provide the directory as available, without warranties of merchantability, fitness for a particular purpose, reliability, availability or rental results. The parties to a rental are responsible for their conduct and agreements.",
          "To the extent permitted by law, you release Eagan Digital LLC and its members, employees and agents from claims arising from independent users’ acts or omissions, rental arrangements, equipment condition, use, delivery and returns. To that same extent we exclude liability for indirect, incidental, special or consequential loss, including lost profits. These terms do not waive claims for our own fraud, gross negligence or willful misconduct, or rights or remedies that applicable law does not allow us to limit.",
        ],
        [
          "Changes and questions",
          "We will post changes with an effective date and give appropriate notice of material changes. We will seek new agreement where required. If a provision is unenforceable, the remaining provisions continue to apply. Contact us about concerns or to request account closure. Cancel any active subscription through Billing before closing your account.",
        ],
      ]}
    />
  );
}
