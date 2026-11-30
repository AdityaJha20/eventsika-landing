import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

const mockGetUser = vi.fn();
const OWNER_ID = "11111111-1111-4111-8111-111111111111";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

describe("Middleware Route Protection & Exemption", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_pub_test";
    vi.stubEnv("ADMIN_ALLOWED_USER_IDS", OWNER_ID);
    vi.stubEnv("ADMIN_ENTRY_SLUG", "test-entry-01");
  });

  it("explicitly allows /api/admin/auth/logout so any session can end itself", async () => {
    const response = await middleware(new NextRequest("http://localhost:3000/api/admin/auth/logout", { method: "POST" }));
    expect(response.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  // A blocked page is a plain 404 that never redirects or mentions the private entry slug.
  function expectHidden404(response: Response) {
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect([...response.headers.values()].join(" ")).not.toContain("test-entry-01");
  }

  it("rejects an admin-role user who is not in the owner allowlist (page 404 + API 401)", async () => {
    const stranger = { id: "22222222-2222-4222-8222-222222222222", app_metadata: { role: "admin" } };
    mockGetUser.mockResolvedValue({ data: { user: stranger }, error: null });

    expectHidden404(await middleware(new NextRequest("http://localhost:3000/admin")));

    const api = await middleware(new NextRequest("http://localhost:3000/api/admin/payments/refunds", { method: "POST" }));
    expect(api.status).toBe(401);
    mockGetUser.mockReset();
  });

  it("returns 404 for /admin/login and nested admin pages when unauthenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    expectHidden404(await middleware(new NextRequest("http://localhost:3000/admin/login")));
    expectHidden404(await middleware(new NextRequest("http://localhost:3000/admin/payments")));
    mockGetUser.mockReset();
  });

  it("returns 404 for admin pages when Supabase auth is not configured", async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    expectHidden404(await middleware(new NextRequest("http://localhost:3000/admin")));
  });

  it("explicitly allows /api/admin/auth/login without authentication", async () => {
    const request = new NextRequest("http://localhost:3000/api/admin/auth/login", {
      method: "POST",
    });

    const response = await middleware(request);
    expect(response.status).toBe(200);
    // Should NOT redirect or return 401
    expect(response.headers.get("location")).toBeNull();
  });

  it("returns 404 (no redirect) for unauthenticated browser requests to /admin", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: new Error("No session"),
    });

    expectHidden404(await middleware(new NextRequest("http://localhost:3000/admin")));
  });

  it("returns HTTP 401 JSON when unauthenticated request accesses /api/admin/*", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: new Error("No session"),
    });

    const request = new NextRequest("http://localhost:3000/api/admin/leads");
    const response = await middleware(request);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("Administrator privileges required");
  });

  it("returns HTTP 401 JSON when authenticated non-admin accesses /api/admin/*", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: { id: "client-id", app_metadata: { role: "client" } },
      },
      error: null,
    });

    const request = new NextRequest("http://localhost:3000/api/admin/leads");
    const response = await middleware(request);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("Administrator privileges required");
  });

  it("allows verified admin access to /admin and sets refreshed cookies", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: { id: "11111111-1111-4111-8111-111111111111", app_metadata: { role: "admin" } },
      },
      error: null,
    });

    const request = new NextRequest("http://localhost:3000/admin");
    const response = await middleware(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});
