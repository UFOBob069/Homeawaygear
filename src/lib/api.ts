import { usePostgres, findHost } from "./pg";
import { z } from "zod";
import { getAdminAuth, getAdminDb } from "./firebase-admin";
import type { Provider } from "@/types";

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export const id = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
export const imageUrl = z.union([
  z.literal(""),
  z.string().regex(/^\/api\/photos\/[a-zA-Z0-9]{20}$/),
  z
    .string()
    .max(2048)
    .url()
    .refine((value) => {
      const u = new URL(value);
      return (
        (u.protocol === "https:" &&
          ["firebasestorage.googleapis.com", "storage.googleapis.com"].includes(
            u.hostname,
          )) ||
        (!!process.env.FIRESTORE_EMULATOR_HOST && u.host === "127.0.0.1:9199")
      );
    }, "Use an uploaded image."),
]);
export async function identity(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new RequestError("Sign in to continue.", 401);
  const user = await getAdminAuth()
    .verifyIdToken(token)
    .catch(() => null);
  if (!user) throw new RequestError("Please sign in again.", 401);
  return user;
}
export async function owner(req: Request) {
  return (await identity(req)).uid;
}
export async function providerFor(req: Request) {
  const uid = await owner(req);
  if (usePostgres) {
    const provider = await findHost(uid);
    if (!provider) throw new RequestError("Set up your storefront first.", 404);
    return { ref: null, provider };
  }
  const snap = await getAdminDb()
    .collection("providers")
    .where("uid", "==", uid)
    .limit(1)
    .get();
  if (snap.empty) throw new RequestError("Set up your storefront first.", 404);
  const doc = snap.docs[0];
  return { ref: doc.ref, provider: { ...doc.data(), id: doc.id } as Provider };
}
export function route(fn: (req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      return Response.json(await fn(req), {
        headers: { "Cache-Control": "private, no-store" },
      });
    } catch (e) {
      if (e instanceof RequestError)
        return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof z.ZodError || e instanceof SyntaxError)
        return Response.json(
          {
            error:
              e instanceof z.ZodError
                ? e.issues[0].path.join(".") + " " + e.issues[0].message
                : "Invalid request.",
          },
          { status: 400 },
        );
      console.error(
        "Request failed",
        new URL(req.url).pathname,
        e instanceof Error ? e.name : "Unknown",
        e instanceof Error &&
          "code" in e &&
          typeof e.code === "string" &&
          /^[A-Z0-9_]{2,26}$/.test(e.code)
          ? e.code
          : "",
      );
      return Response.json(
        { error: "Service unavailable. Please try again." },
        { status: 503 },
      );
    }
  };
}
