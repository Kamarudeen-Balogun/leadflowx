/**
 * Team role hierarchy — single source of truth for who can manage whom.
 *
 * Two orthogonal concepts live on OrgMembership (per-org, so they never collide
 * with the personal profile stored on User):
 *   - permission role: owner > admin > member > viewer
 *   - office title:     a display badge for chat (CEO, Head of Sales, …),
 *                       tier-gated by the permission role.
 *
 * The rule the user asked for — "nobody removes an owner, no admin removes
 * another admin, admin can only remove viewers" — generalizes to: you may only
 * act on someone STRICTLY BELOW you, and never on an owner. canManage() encodes
 * exactly that so every API and the UI agree.
 */

export type OrgRole = "owner" | "admin" | "member" | "viewer";

// Higher number = more authority.
export const ROLE_RANK: Record<OrgRole, number> = {
  owner: 3,
  admin: 2,
  member: 1,
  viewer: 0,
};

export const ALL_ROLES: OrgRole[] = ["owner", "admin", "member", "viewer"];

/** Normalize an arbitrary stored string to a known role (defaults to viewer). */
export function normalizeRole(role: string | null | undefined): OrgRole {
  return role && role in ROLE_RANK ? (role as OrgRole) : "viewer";
}

export function roleRank(role: string | null | undefined): number {
  return ROLE_RANK[normalizeRole(role)];
}

/**
 * Can `actor` manage `target` (change role / remove)?
 * True only when the actor outranks the target AND the target is not an owner.
 * An owner can never be managed via this path (ownership transfer is a separate,
 * explicit action).
 */
export function canManage(
  actorRole: string | null | undefined,
  targetRole: string | null | undefined
): boolean {
  const actor = normalizeRole(actorRole);
  const target = normalizeRole(targetRole);
  if (target === "owner") return false;
  return ROLE_RANK[actor] > ROLE_RANK[target];
}

/**
 * Which roles `actor` is allowed to assign (on invite or promote/demote).
 * You can only grant a role strictly below your own — so an admin can create
 * members/viewers but not other admins, and an owner can grant admin/member/viewer
 * but never another owner (transfer ownership is explicit).
 */
export function assignableRoles(actorRole: string | null | undefined): OrgRole[] {
  const actor = ROLE_RANK[normalizeRole(actorRole)];
  return ALL_ROLES.filter((r) => r !== "owner" && ROLE_RANK[r] < actor);
}

export function canAssignRole(
  actorRole: string | null | undefined,
  targetRole: string | null | undefined
): boolean {
  return assignableRoles(actorRole).includes(normalizeRole(targetRole));
}

/** Owners and admins can open the team-management surface. */
export function canManageTeam(role: string | null | undefined): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin";
}

/**
 * Office titles a member may pick for their chat badge, gated by permission role.
 * These are display-only and stored on OrgMembership.title, distinct from
 * User.name / User.jobRole so the personal profile is never overwritten.
 */
export const OFFICE_TITLES: Record<OrgRole, string[]> = {
  owner: ["CEO", "Founder", "Managing Director", "President"],
  admin: ["Manager", "Director", "Head of Sales", "Head of Marketing", "HR", "Operations Lead"],
  member: ["Sales Rep", "Account Executive", "Marketer", "Support", "Analyst", "Coordinator"],
  viewer: ["Observer", "Guest", "Stakeholder"],
};

/** All titles at or below the actor's tier (higher tiers may pick lower titles too). */
export function assignableTitles(role: string | null | undefined): string[] {
  const rank = ROLE_RANK[normalizeRole(role)];
  const titles: string[] = [];
  for (const r of ALL_ROLES) {
    if (ROLE_RANK[r] <= rank) titles.push(...OFFICE_TITLES[r]);
  }
  return Array.from(new Set(titles));
}

/** Human label for a role. */
export function roleLabel(role: string | null | undefined): string {
  const r = normalizeRole(role);
  return r.charAt(0).toUpperCase() + r.slice(1);
}

/**
 * Material-symbol icon name + accent color per role, for chat badges and the
 * team roster. Shared so the badge looks identical everywhere it appears.
 */
export const ROLE_ICON: Record<OrgRole, string> = {
  owner: "workspace_premium",
  admin: "shield_person",
  member: "badge",
  viewer: "visibility",
};

export function roleIcon(role: string | null | undefined): string {
  return ROLE_ICON[normalizeRole(role)];
}

/** Tailwind text/bg accent classes per role (works in light + dark themes). */
export const ROLE_ACCENT: Record<OrgRole, { text: string; bg: string; ring: string }> = {
  owner: { text: "text-amber-500", bg: "bg-amber-500/15", ring: "ring-amber-500/30" },
  admin: { text: "text-primary-light", bg: "bg-primary/15", ring: "ring-primary/30" },
  member: { text: "text-emerald-500", bg: "bg-emerald-500/15", ring: "ring-emerald-500/30" },
  viewer: { text: "text-text-secondary", bg: "bg-surface-container-high", ring: "ring-border-subtle" },
};

export function roleAccent(role: string | null | undefined) {
  return ROLE_ACCENT[normalizeRole(role)];
}
