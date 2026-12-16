import Account from "@/components/Account";
export const metadata = { robots: { index: false, follow: false } };
export default async function Signup({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; cadence?: string }>;
}) {
  const { plan, cadence } = await searchParams;
  return <Account signup plan={plan} cadence={cadence} />;
}
