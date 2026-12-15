import { redirect } from "next/navigation";
export default async function Search({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  const query = new URLSearchParams();
  if (q.destination) query.set("where", q.destination);
  redirect("/?" + query.toString());
}
