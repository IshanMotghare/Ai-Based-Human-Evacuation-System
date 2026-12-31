/**
 * lib/user-store.ts
 * 
 * Shared in-memory store for registered users.
 * Exported from a single lib file to avoid Next.js module isolation
 * issues when importing directly between API routes.
 */

export const registeredUsers = new Map<string, any>()
