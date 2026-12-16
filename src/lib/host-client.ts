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
    file.size > 24 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("Choose a JPG, PNG or WebP up to 24 MB.");
  if (file.size > 1500000) {
    const photo = await createImageBitmap(file).catch(() => null);
    if (!photo) throw Error("Re-export this photo as JPG and try again.");
    const canvas = document.createElement("canvas");
    const factor = Math.min(1, 1600 / Math.max(photo.width, photo.height));
    canvas.width = Math.max(1, Math.round(factor * photo.width));
    canvas.height = Math.max(1, Math.round(factor * photo.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      photo.close();
      throw Error("Try a smaller photo.");
    }
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    photo.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.84),
    );
    if (!blob) throw Error("Try a smaller photo.");
    file = new File([blob], "photo.webp", { type: blob.type });
  }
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
