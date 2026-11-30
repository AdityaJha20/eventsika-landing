/**
 * Server-only admin access configuration (never read these from client code;
 * neither variable is NEXT_PUBLIC_, so Next.js never inlines them into bundles).
 *
 * Both checks FAIL CLOSED in every environment: a missing or malformed value
 * disables the admin entry page / denies every admin, rather than falling back.
 */

const SLUG_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Path of the private admin login page (e.g. "/<ADMIN_ENTRY_SLUG>"), or null when unconfigured/invalid. */
export function getAdminEntryPath(): string | null {
  const slug = process.env.ADMIN_ENTRY_SLUG?.trim();
  return slug && SLUG_PATTERN.test(slug) ? `/${slug}` : null;
}

/** Parsed ADMIN_ALLOWED_USER_IDS. Any malformed entry invalidates the whole list (fail closed). */
function getAllowedAdminUserIds(): Set<string> {
  const ids = (process.env.ADMIN_ALLOWED_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean);
  if (ids.some((id) => !UUID_PATTERN.test(id))) return new Set();
  return new Set(ids);
}

/**
 * The single admin authorization rule, shared by middleware, server layouts,
 * admin API routes and the login endpoint: server-controlled
 * app_metadata.role === "admin" AND the Supabase user id is allowlisted.
 */
export function isAuthorizedAdmin(
  user: { id?: string; app_metadata?: Record<string, unknown> } | null | undefined
): boolean {
  if (!user?.id || user.app_metadata?.role !== "admin") return false;
  return getAllowedAdminUserIds().has(user.id.toLowerCase());
}
