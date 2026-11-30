import { CommunityRole } from "@prisma/client";

export type CommunityPermission =
  | "VIEW_COMMUNITY"
  | "CREATE_INITIATIVE"
  | "EDIT_ANY_POINT"
  | "DELETE_ANY_POINT"
  | "VIEW_COMMUNITY_ANALYTICS"
  | "MANAGE_CODES"
  | "MANAGE_MEMBERS";

const ROLE_PERMISSIONS: Record<CommunityRole, CommunityPermission[]> = {
  ADMIN: [
    "VIEW_COMMUNITY",
    "CREATE_INITIATIVE",
    "EDIT_ANY_POINT",
    "DELETE_ANY_POINT",
    "VIEW_COMMUNITY_ANALYTICS",
    "MANAGE_CODES",
    "MANAGE_MEMBERS",
  ],
  AUTHORIZED: [
    "VIEW_COMMUNITY",
    "CREATE_INITIATIVE",
  ],
  MEMBER: [
    "VIEW_COMMUNITY",
  ],
};

export function hasCommunityPermission(
  role: CommunityRole | null | undefined,
  permission: CommunityPermission,
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin) return true;
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}