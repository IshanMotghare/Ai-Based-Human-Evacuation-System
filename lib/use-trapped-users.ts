"use client"

import { useState, useEffect, useCallback } from "react"

export function useTrappedUsers() {
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/users/trapped", { cache: "no-store" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setUsers(data)
    } catch (e: any) {
      console.error("Failed to fetch trapped users", e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUsers()
    const id = setInterval(fetchUsers, 5000)
    return () => clearInterval(id)
  }, [fetchUsers])

  return { users, refreshUsers: fetchUsers, loading }
}
