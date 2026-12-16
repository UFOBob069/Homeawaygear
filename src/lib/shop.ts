// Store only normalized public web links. No credentials, email links or local hosts.
export function publicWebsite(input?: string) {
  const raw = input?.trim();
  if (!raw || /[\s@\\]/.test(raw) || raw.startsWith("/")) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    if (
      url.username ||
      url.password ||
      url.port ||
      !/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
        url.hostname,
      ) ||
      /\.(local|localhost|internal)$/i.test(url.hostname)
    )
      return "";
    if (decodeURIComponent(url.href).includes("@")) return "";
    return url.href;
  } catch {
    return "";
  }
}
export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export function seasonLabel(season?: number[]) {
  if (!season?.length || season.length === 12) return "Year-round";
  const ranges: string[] = [];
  for (let i = 1; i <= 12; i++) {
    if (!season.includes(i)) continue;
    const start = i;
    while (i < 12 && season.includes(i + 1)) i++;
    ranges.push(months[start - 1] + (start === i ? "" : "–" + months[i - 1]));
  }
  return ranges.join(", ");
}
export function inSeason(
  season: number[] | undefined,
  from: string,
  to: string,
) {
  if (!from || !season?.length || season.length === 12) return true;
  const index = (d: string) =>
    Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
  const start = index(from),
    end = index(to || from);
  if (!(end >= start) || end - start >= 11) return false;
  for (let i = start; i <= end; i++)
    if (!season.includes((i % 12) + 1)) return false;
  return true;
}
