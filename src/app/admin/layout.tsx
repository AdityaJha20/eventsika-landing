import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminSession } from "@/lib/backend/auth/require-admin";
import { AdminShell } from "./AdminShell";

export const metadata: Metadata = {
  title: {
    default: "Admin Portal | Eventsika",
    template: "%s | Eventsika Admin",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authResult = await requireAdminSession();

  if (!authResult.authorized) {
    // 404, not a redirect: never reveal that /admin exists or where the login page is.
    notFound();
  }

  return <AdminShell>{children}</AdminShell>;
}
