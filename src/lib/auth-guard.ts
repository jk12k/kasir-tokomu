import { getServerSession } from "next-auth";
import { Role } from "@prisma/client";
import { authOptions } from "@/auth";
import { apiError } from "@/lib/api-utils";

export type ApiSessionUser = {
  id: string;
  outletId: string;
  outletSlug: string;
  role: Role;
  name?: string | null;
  email?: string | null;
};

export async function getCurrentSession() {
  return getServerSession(authOptions);
}

export async function requireSession() {
  const session = await getCurrentSession();

  if (!session?.user?.id || !session.user.outletId || !session.user.role) {
    return {
      ok: false as const,
      response: apiError("Unauthorized", 401)
    };
  }

  const user: ApiSessionUser = {
    id: session.user.id,
    outletId: session.user.outletId,
    outletSlug: session.user.outletSlug,
    role: session.user.role,
    name: session.user.name,
    email: session.user.email
  };

  return {
    ok: true as const,
    session,
    user
  };
}

export async function requireRole(roles: Role[]) {
  const auth = await requireSession();
  if (!auth.ok) return auth;

  if (auth.user.role === Role.ADMIN) {
    return auth;
  }

  if (!roles.includes(auth.user.role)) {
    return {
      ok: false as const,
      response: apiError("Forbidden", 403)
    };
  }

  return auth;
}

export async function requireOutletAccess(roles?: Role[]) {
  return roles?.length ? requireRole(roles) : requireSession();
}

export async function requireAuth(roles?: Role[]) {
  return requireOutletAccess(roles);
}

export function assertResourceBelongsToOutlet(resourceOutletId: string | null | undefined, sessionOutletId: string) {
  return Boolean(resourceOutletId && resourceOutletId === sessionOutletId);
}
