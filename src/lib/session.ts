import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Role } from "@/domain/labels";

export type SessionUser = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: Role;
  customerId: string | null;
};

const COOKIE = "ce_session";

function secret() {
  return new TextEncoder().encode(process.env.AUTH_SECRET || "dev-only-cruz-energy-secret-change-me");
}

export async function signSession(user: SessionUser) {
  const token = await new SignJWT(user)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setExpirationTime("7d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function readSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return {
      id: String(payload.id ?? payload.sub),
      organizationId: String(payload.organizationId),
      name: String(payload.name),
      email: String(payload.email),
      role: payload.role as Role,
      customerId: payload.customerId ? String(payload.customerId) : null,
    };
  } catch {
    return null;
  }
}

export function canManage(user: SessionUser, toggle: string, permissions: Record<string, boolean>): boolean {
  if (user.role === "cliente") return false;
  if (user.role === "owner" || user.role === "admin") return true;
  return permissions[toggle] !== false;
}

export function assigneeRestricted(user: SessionUser, permissions: Record<string, boolean>, kind: "deals" | "plants") {
  if (user.role === "owner" || user.role === "admin") return false;
  const key = kind === "deals" ? "restrictDealsByAssignee" : "restrictPlantsByAssignee";
  return permissions[key] === true;
}
