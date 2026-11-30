import { describe, it, expect, vi, afterEach } from "vitest";
import { getAdminEntryPath, isAuthorizedAdmin } from "../admin-access";

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

afterEach(() => vi.unstubAllEnvs());

describe("getAdminEntryPath", () => {
  it("returns /<slug> for a valid configured slug", () => {
    vi.stubEnv("ADMIN_ENTRY_SLUG", "test-entry-01");
    expect(getAdminEntryPath()).toBe("/test-entry-01");
  });

  it("fails closed in production when the slug is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_ENTRY_SLUG", "");
    expect(getAdminEntryPath()).toBeNull();
  });

  it.each(["short", "has/slash", "../admin", "a b c d e f", "x".repeat(65)])("rejects malformed slug %j", (slug) => {
    vi.stubEnv("ADMIN_ENTRY_SLUG", slug);
    expect(getAdminEntryPath()).toBeNull();
  });
});

describe("isAuthorizedAdmin (role + owner allowlist)", () => {
  const admin = (id: string, extra: Record<string, unknown> = {}) => ({ id, app_metadata: { role: "admin", ...extra } });

  it("allows an allowlisted user with app_metadata.role === 'admin'", () => {
    vi.stubEnv("ADMIN_ALLOWED_USER_IDS", ` ${OTHER} , ${OWNER.toUpperCase()} `);
    expect(isAuthorizedAdmin(admin(OWNER))).toBe(true);
  });

  it("rejects an admin-role user who is not allowlisted", () => {
    vi.stubEnv("ADMIN_ALLOWED_USER_IDS", OWNER);
    expect(isAuthorizedAdmin(admin(OTHER))).toBe(false);
  });

  it("rejects an allowlisted user without the admin role, including user_metadata spoofing", () => {
    vi.stubEnv("ADMIN_ALLOWED_USER_IDS", OWNER);
    expect(isAuthorizedAdmin({ id: OWNER, app_metadata: { role: "client" } })).toBe(false);
    expect(isAuthorizedAdmin({ id: OWNER, app_metadata: {}, user_metadata: { role: "admin" } } as never)).toBe(false);
    expect(isAuthorizedAdmin(null)).toBe(false);
  });

  it("fails closed when the allowlist is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_ALLOWED_USER_IDS", "");
    expect(isAuthorizedAdmin(admin(OWNER))).toBe(false);
  });

  it("fails closed when any allowlist entry is malformed", () => {
    vi.stubEnv("ADMIN_ALLOWED_USER_IDS", `${OWNER},not-a-uuid`);
    expect(isAuthorizedAdmin(admin(OWNER))).toBe(false);
  });
});
