import { describe, it, expect, vi, afterEach } from "vitest";
import { isValidElement } from "react";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import AdminEntryPage, { metadata } from "../[slug]/page";

const render = (slug: string) => AdminEntryPage({ params: Promise.resolve({ slug }) });

afterEach(() => vi.unstubAllEnvs());

describe("Private admin entry route /[slug]", () => {
  it("renders the admin login interface for the configured slug", async () => {
    vi.stubEnv("ADMIN_ENTRY_SLUG", "test-entry-01");
    expect(isValidElement(await render("test-entry-01"))).toBe(true);
  });

  it("returns a genuine 404 for any other slug", async () => {
    vi.stubEnv("ADMIN_ENTRY_SLUG", "test-entry-01");
    await expect(render("test-entry-02")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(render("login")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("fails closed (404) in production when ADMIN_ENTRY_SLUG is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_ENTRY_SLUG", "");
    await expect(render("undefined")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(render("")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("is noindex / nofollow", () => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });
});

describe("Legacy /login route", () => {
  // src/app/login no longer exists, so /login is served by /[slug] and must 404 without redirecting.
  it("returns 404 (never a redirect to the private URL)", async () => {
    vi.stubEnv("ADMIN_ENTRY_SLUG", "test-entry-01");
    await expect(render("login")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
