"use client"

import { useEffect } from "react"

export function registerServiceWorker() {
  if (typeof window === "undefined" || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js').then(() => {
    console.log('sw registered')
  }).catch(console.error)
}

export async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
  const reg = await navigator.serviceWorker.register('/sw.js')
  const vap = await fetch('/api/vapid').then((r) => r.json()).catch(() => null)
  const publicKey = vap?.publicKey
  if (!publicKey) return null
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
  await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) })
  return sub
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}
