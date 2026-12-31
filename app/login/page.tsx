"use client"

import { useState } from "react"

export default function LoginPage() {
  const [name, setName] = useState("")
  const [mobile, setMobile] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    if (!name || !mobile) {
      setError("Please enter name and mobile number")
      return
    }
    setLoading(true)
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mobile }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j?.error || "Failed to save user")
        setLoading(false)
        return
      }
      // success - redirect to home
      window.location.href = "/"
    } catch (err) {
      setError("Network error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6">
        <h2 className="mb-4 text-lg font-semibold">Login / Register</h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="text-sm">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" />

          <label className="text-sm">Mobile number</label>
          <input value={mobile} onChange={(e) => setMobile(e.target.value)} className="input" />

          {error && <div className="text-sm text-danger">{error}</div>}

          <button disabled={loading} className="mt-2 rounded bg-safe px-3 py-2 text-white">
            {loading ? "Saving..." : "Login"}
          </button>
        </form>
        <div className="mt-4">
          <button
            onClick={async () => {
              // register service worker & subscribe for push
              // eslint-disable-next-line @typescript-eslint/no-var-requires
              const mod = await import('../components/push-subscribe')
              try {
                await mod.registerServiceWorker()
                await mod.subscribeToPush()
                alert('Subscribed to push (if browser supports it)')
              } catch (e) {
                alert('Push subscription failed')
              }
            }}
            className="mt-2 rounded bg-primary px-3 py-2 text-white"
          >
            Enable Notifications
          </button>
        </div>
      </div>
    </div>
  )
}
