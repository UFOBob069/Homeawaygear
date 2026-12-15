import Account from "@/components/Account";
export const metadata = { robots: { index: false, follow: false } };
export default async function Signup({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  return <Account signup plan={(await searchParams).plan} />;
}
