const isProduction = process.env.NODE_ENV === "production"

function requiredSecret(name: string, developmentFallback: string): string | null {
    const value = process.env[name]?.trim()
    if (value) return value
    return isProduction ? null : developmentFallback
}

export function getAdminUsername(): string | null {
    return requiredSecret("ADMIN_USERNAME", "admin")
}

export function getAdminPassword(): string | null {
    return requiredSecret("ADMIN_PASSWORD", "admin123")
}

export function getAdminSessionSecret(): string | null {
    return requiredSecret("ADMIN_SESSION_SECRET", "evacsys-dev-session-change-me")
}

export function getSensorApiKey(): string | null {
    return requiredSecret("SENSOR_API_KEY", "sensor-secret-key")
}

export function hasAdminSession(request: Request): boolean {
    const secret = getAdminSessionSecret()
    const cookieHeader = request.headers.get("cookie") || ""
    const session = cookieHeader
        .split(";")
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith("admin_session="))
        ?.slice("admin_session=".length)

    return Boolean(secret && session && session === secret)
}