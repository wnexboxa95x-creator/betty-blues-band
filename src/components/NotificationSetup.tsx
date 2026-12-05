"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

type Status = "checking" | "unsupported" | "off" | "on" | "denied";

export function NotificationSetup() {
  // Always starts as "checking" (matches the server-rendered null) — the
  // real check only runs client-side in the effect below, so there's no
  // hydration mismatch between server and client on first paint.
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    async function detect() {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      ) {
        setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setStatus("denied");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const existing = await reg.pushManager.getSubscription();
        setStatus(existing ? "on" : "off");
      } catch {
        setStatus("unsupported");
      }
    }
    detect();
  }, []);

  async function enable() {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setStatus("denied");
      return;
    }

    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    });

    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });

    setStatus("on");
  }

  if (status === "checking" || status === "unsupported" || status === "on") return null;

  return (
    <button
      onClick={enable}
      disabled={status === "denied"}
      title={status === "denied" ? "Las bloqueaste en el navegador — actívalas desde sus ajustes." : undefined}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-elevated-2)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
    >
      🔔 {status === "denied" ? "Notificaciones bloqueadas" : "Activar notificaciones"}
    </button>
  );
}
