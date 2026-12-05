export function notifyBand(title: string, body: string, url?: string) {
  fetch("/api/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, body, url }),
  }).catch(() => {
    // Best-effort — a failed push notification shouldn't surface as an error.
  });
}
