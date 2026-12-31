/**
 * Helper utilities for Web Push notification registration and subscription.
 */

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) {
    console.warn("Service Worker is not supported in this browser.")
    return null
  }
  return await navigator.serviceWorker.register("/sw.js")
}

export async function subscribeToPush(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push notifications are not supported in this browser.")
  }

  const reg = await navigator.serviceWorker.ready

  // Get VAPID public key from backend
  const res = await fetch("/api/vapid")
  if (!res.ok) throw new Error("Failed to fetch VAPID key")
  const { publicKey } = await res.json()

  if (!publicKey) throw new Error("VAPID public key is missing")

  const convertedKey = urlBase64ToUint8Array(publicKey)
  const subscription = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: convertedKey,
  })

  // Register subscription on backend
  await fetch("/api/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription),
  })

  return subscription
}
