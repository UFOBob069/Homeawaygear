// A timeout can occur after Resend accepts an email. Reuse the same key on retry.
export async function submitEmail(key: string, payload: object) {
  let providerId: string | null = null,
    state: "sent" | "failed" | "uncertain" = "uncertain";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify(payload),
    });
    if (response.ok) {
      const result = await response.json();
      if (typeof result.id === "string") {
        providerId = result.id;
        state = "sent";
      }
    } else if (response.status < 500 && response.status !== 409)
      state = "failed";
  } catch {
    /* Timeouts may happen after acceptance. Preserve the same key for retry. */
  }

  return { state, providerId };
}
