import { schedule, flush } from "./mail";
import { flushFollowUps } from "./outreach";

export async function processDueMail() {
  const deadline = Date.now() + 40000;
  await schedule();
  const accounts = await flush();
  const followUps = await flushFollowUps(deadline);
  return accounts + followUps;
}
