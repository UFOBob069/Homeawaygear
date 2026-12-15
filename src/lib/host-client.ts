import { pgBackend, refreshDashboard } from "./pg-client";
import { auth, storage } from "./firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
export async function hostRequest(
  path: string,
  data: unknown,
  method = "POST",
) {
  const token = await auth.currentUser?.getIdToken();
  const send = () =>
    fetch("/api/" + path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
  let res = await send();
  // The Postgres profile upsert is keyed by owner. Never replay gear creation or payments.
  if (
    pgBackend &&
    path === "profile" &&
    method === "POST" &&
    res.status === 503
  ) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    res = await send();
  }
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Couldn’t save changes.");
  if (pgBackend) refreshDashboard();
  return body;
}
export async function upload(file?: File) {
  if (!file?.size) return "";
  if (
    file.size >= 5 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw new Error("Choose a JPG, PNG or WebP smaller than 5 MB.");
  if (process.env.NEXT_PUBLIC_PHOTO_STORE !== "storage") {
    const token = await auth.currentUser?.getIdToken();
    if (file.size > 4 * 1024 * 1024)
      throw new Error("Choose a photo under 4 MB.");
    const res = await fetch("/api/photos", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
      body: file,
    });
    if (!res.ok)
      throw new Error(
        (await res.json()).error || "Unable to upload this photo.",
      );
    return (await res.json()).url as string;
  }
  const image = ref(
    storage,
    "providers/" + auth.currentUser!.uid + "/" + crypto.randomUUID(),
  );
  await uploadBytes(image, file);
  return getDownloadURL(image);
}
