"use client";

import { useEffect } from "react";

/**
 * Registers the service worker unconditionally (independent of the
 * notification permission flow in NotificationSetup) — Chrome's "Install
 * app" criteria on Android wants an active service worker regardless of
 * whether the user has granted/denied notifications.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return null;
}
