import { pageMeta } from "@/lib/seo";
import { Policy } from "@/components/Policy";
export const metadata = pageMeta(
  "/privacy",
  "Privacy Policy | HomeAwayGear",
  "Learn how Eagan Digital LLC handles your information, supplier invitations, analytics and privacy requests on HomeAwayGear.",
  {},
);
export default function Privacy() {
  return (
    <Policy
      title="Privacy Policy"
      effective="December 18, 2026"
      intro="Eagan Digital LLC operates HomeAwayGear and handles the information described here. You can browse the directory without creating an account."
      sections={[
        [
          "What we collect",
          "Suppliers provide login details, an inquiry address, a business profile, service areas, images, gear, rates, availability and billing information. We record account activity, agreement versions, promo code use, subscription status, support requests and moderation actions. Stripe handles payment credentials. We receive billing identifiers and subscription details.",
          "If you contact a supplier, we collect your name, email address, selected gear, trip dates, location and message. We use gear requests to identify what travelers need in each area, recruit suppliers and respond to requests. Support forms also collect what you choose to share, such as a website or reported listing. Avoid adding sensitive information, payment details or personal information about children.",
        ],
        [
          "Direct emails and supplier invitations",
          "An administrator may email you to respond to your request or follow up with your permission. A supplier invitation may include up to two automated reminders, on days 10 and 20. They stop if you sign up, start a trial or unsubscribe. We use Resend for delivery. Our admin activity log records the address, time and sending status. You can unsubscribe from personal notes and supplier invitations using the email link. Account notices and traveler inquiries are separate.",
          "We store supplier contact details, consent records, outreach notes and follow-up dates. We use an invitation identifier and promo code to match signups, trial starts and subscriptions to invitations. You can unsubscribe using the link in the email or by contacting us. We keep a record of opt-outs to prevent future recruitment emails.",
        ],
        [
          "What others see",
          "Public storefronts may show your selected name, map pin, service area, hours, website, photos and listing details. Use an approximate public location and leave private information out of public text and images. Images can be viewed by anyone with the file link. Public pages may appear in search engines.",
          "The directory keeps your inquiry address out of the public contact form. We store inquiries in the supplier inbox and forward them by email. The supplier sees the traveler’s details. Replying directly reveals the supplier’s email to the traveler. Suppliers handle their own use of rental information.",
        ],
        [
          "Search, location and voice",
          "Searches can send a destination or ZIP to our server. Your device can share its location if you choose nearby search. Map providers receive tile requests for the displayed area, and ZIP lookup sends the entered ZIP to Zippopotam.us. Your browser handles microphone transcription and may use a remote speech service. We do not store voice recordings. Search interpretation runs in the browser.",
        ],
        [
          "Cookies and analytics",
          "We use browser storage for sign-in, saved favorites, plan selection, your pending promo code and your privacy choices. If you opt in, we count interactions like page visits, listing views, account setup, subscriptions and inquiries. We may associate outreach campaign tags with a supplier account. Google Analytics may use cookies, device and traffic information to measure these events. We do not include inquiry messages, voice transcripts or email fields in our analytics events.",
          "Choose Cookie settings in the footer to change your preference. Declining optional analytics does not affect your ability to browse or publish. You can clear saved items and preferences in your browser. Service logs and abuse prevention may use network information such as IP addresses, request details and hashed rate limits.",
        ],
        [
          "How we use and share information",
          "We use information to provide the directory, deliver messages, bill suppliers, prevent abuse, provide support, improve the service and meet legal obligations. Operational email includes account verification, publication, inquiry and trial and billing reminders. Manage optional setup reminders and monthly reports in Billing.",
          "Our providers include Vercel for hosting, Google Firebase for authentication, Supabase for storage, Resend for email and Stripe for billing. Providers may process data in the United States or other countries. We may disclose information when legally required, to protect people or rights, or in a business transfer. We do not sell your personal information.",
        ],
        [
          "Retention and choices",
          "We retain information as needed for the service, support, safety, dispute resolution and legal or accounting obligations. Cancellation or trial expiration hides listings and preserves your drafts. Contact us to request access, correction, deletion, a copy of your information or account closure. We may verify your identity and retain records when required or permitted by law. Copies already delivered to a supplier or traveler are outside our control.",
          "The service is intended for adults. Contact us if a child has submitted personal information. We use access controls to protect information, but no system is perfectly secure. We will update the date of this policy and give notice of material changes as appropriate.",
        ],
      ]}
    />
  );
}
