import Link from "next/link";
import { Navbar } from "./layout/Navbar";
import { Footer } from "./layout/Footer";
import { operator } from "@/lib/policies";
export function Policy({
  title,
  intro,
  sections,
  effective = "December 15, 2026",
}: {
  title: string;
  intro: string;
  sections: string[][];
  effective?: string;
}) {
  return (
    <>
      <Navbar />
      <main className="legal wrap">
        <p className="eyebrow">HomeAwayGear · {operator}</p>
        <h1>{title}</h1>
        <p>Effective {effective}</p>
        <p className="intro">{intro}</p>
        {sections.map(([heading, ...body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
        <section>
          <h2>Get in touch</h2>
          <p>
            Contact Eagan Digital LLC at{" "}
            <a href="mailto:david@homeawaygear.com">david@homeawaygear.com</a>{" "}
            or use our <Link href="/support">support form</Link>. For a privacy
            request or listing report, choose the matching topic.
          </p>
        </section>
        <nav>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/supplier-agreement">Supplier Agreement</Link>
          <Link href="/privacy">Privacy Policy</Link>
        </nav>
      </main>
      <Footer />
    </>
  );
}
