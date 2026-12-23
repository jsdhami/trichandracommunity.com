import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import type { AdminPermission } from "@/lib/admin-users";

export async function requireOwnerSession() {
  const identity = await getAdminSession();
  if (!identity) {
    return { response: NextResponse.json({ error: "An admin session is required." }, { status: 401 }) } as const;
  }
  if (identity.role !== "owner") {
    return { response: NextResponse.json({ error: "Only the owner can manage Drive storage or editor access." }, { status: 403 }) } as const;
  }
  return { identity } as const;
}

export async function requireAdminPermission(permission: AdminPermission) {
  const identity = await getAdminSession();
  if (!identity) {
    return { response: NextResponse.json({ error: "An admin session is required." }, { status: 401 }) } as const;
  }
  if (identity.role !== "owner" && !identity.permissions.includes(permission)) {
    return { response: NextResponse.json({ error: "Your account does not have permission to perform this action." }, { status: 403 }) } as const;
  }
  return { identity } as const;
}
