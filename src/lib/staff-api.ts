import type { OutletMember, User } from "@prisma/client";

export type StaffMember = OutletMember & {
  user: Pick<User, "id" | "name" | "email" | "isActive" | "isSystemAdmin" | "createdAt" | "updatedAt">;
};

export function serializeStaff(member: StaffMember) {
  return {
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    isActive: member.isActive && member.user.isActive,
    isProtectedSystemAdmin:
      member.user.isSystemAdmin || member.role === "ADMIN" || member.user.email.toLowerCase() === "admin@outletmu.test",
    createdAt: member.createdAt.toISOString(),
    updatedAt: member.updatedAt.toISOString()
  };
}
