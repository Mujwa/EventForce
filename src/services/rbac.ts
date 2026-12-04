import type { OrganisationMember, PermissionCode, RoleSlug } from '../types/domain';

export interface RoleDefinition {
  slug: RoleSlug;
  name: string;
  level: number;
  description: string;
  permissions: PermissionCode[];
}

export const ROLE_DEFINITIONS: Record<RoleSlug, RoleDefinition> = {
  platform_super_admin: {
    slug: 'platform_super_admin',
    name: 'Platform Super Administrator',
    level: 1,
    description: 'Full cross-organisation governance and platform system configuration',
    permissions: [
      'platform.manage',
      'organisation.manage',
      'events.read',
      'events.write',
      'capacity.read',
      'capacity.expand',
      'participants.read',
      'participants.write',
      'participants.import',
      'participants.export',
      'geography.read',
      'staff.manage',
      'volunteers.manage',
      'attendance.scan',
      'communications.send',
      'finance.read',
      'finance.write',
      'audit.read',
    ],
  },
  organisation_admin: {
    slug: 'organisation_admin',
    name: 'Organisation Administrator',
    level: 2,
    description: 'Full administrative control inside a single isolated organisation',
    permissions: [
      'organisation.manage',
      'events.read',
      'events.write',
      'capacity.read',
      'capacity.expand',
      'participants.read',
      'participants.write',
      'participants.import',
      'participants.export',
      'geography.read',
      'staff.manage',
      'volunteers.manage',
      'attendance.scan',
      'communications.send',
      'finance.read',
      'finance.write',
      'audit.read',
    ],
  },
  national_coordinator: {
    slug: 'national_coordinator',
    name: 'National Coordinator',
    level: 3,
    description: 'Oversees national mobilisation campaigns, targets, and regional leads',
    permissions: [
      'events.read',
      'events.write',
      'capacity.read',
      'participants.read',
      'participants.write',
      'participants.import',
      'participants.export',
      'geography.read',
      'staff.manage',
      'volunteers.manage',
      'attendance.scan',
      'communications.send',
      'finance.read',
    ],
  },
  regional_coordinator: {
    slug: 'regional_coordinator',
    name: 'Regional Coordinator',
    level: 4,
    description: 'Manages multi-county/state operations and regional performance reports',
    permissions: [
      'events.read',
      'events.write',
      'capacity.read',
      'participants.read',
      'participants.write',
      'participants.import',
      'geography.read',
      'volunteers.manage',
      'attendance.scan',
      'communications.send',
    ],
  },
  county_coordinator: {
    slug: 'county_coordinator',
    name: 'County Coordinator',
    level: 5,
    description: 'Coordinates county mobilisation targets, teams, and local outreach',
    permissions: [
      'events.read',
      'capacity.read',
      'participants.read',
      'participants.write',
      'participants.import',
      'geography.read',
      'volunteers.manage',
      'attendance.scan',
      'communications.send',
    ],
  },
  constituency_coordinator: {
    slug: 'constituency_coordinator',
    name: 'Constituency Coordinator',
    level: 6,
    description: 'Leads constituency/district teams and ward-level recruitment',
    permissions: [
      'events.read',
      'capacity.read',
      'participants.read',
      'participants.write',
      'geography.read',
      'volunteers.manage',
      'attendance.scan',
      'communications.send',
    ],
  },
  ward_coordinator: {
    slug: 'ward_coordinator',
    name: 'Ward Coordinator',
    level: 7,
    description: 'Manages ward mobilisation lists, outreach volunteers, and check-ins',
    permissions: [
      'events.read',
      'capacity.read',
      'participants.read',
      'participants.write',
      'geography.read',
      'volunteers.manage',
      'attendance.scan',
    ],
  },
  team_leader: {
    slug: 'team_leader',
    name: 'Team Leader',
    level: 8,
    description: 'Supervises field volunteers and event check-in stations',
    permissions: ['events.read', 'participants.read', 'volunteers.manage', 'attendance.scan'],
  },
  volunteer: {
    slug: 'volunteer',
    name: 'Volunteer',
    level: 9,
    description: 'Executes QR check-in scanning and field mobilisation support',
    permissions: ['events.read', 'attendance.scan'],
  },
  participant: {
    slug: 'participant',
    name: 'Participant',
    level: 10,
    description: 'Registered event attendee accessing personal passes and updates',
    permissions: [],
  },
};

export function hasPermission(member: OrganisationMember | null, permission: PermissionCode): boolean {
  if (!member || member.status !== 'active') return false;
  return ROLE_DEFINITIONS[member.role]?.permissions.includes(permission) ?? false;
}

export function canAccessOrganisation(actor: OrganisationMember | null, targetOrganisationId: string): boolean {
  if (!actor || actor.status !== 'active') return false;
  if (actor.role === 'platform_super_admin') return true;
  return actor.organisationId === targetOrganisationId;
}

export function assertPermission(
  actor: OrganisationMember | null,
  targetOrganisationId: string,
  permission: PermissionCode,
): void {
  if (!canAccessOrganisation(actor, targetOrganisationId)) {
    throw new Error('403 Forbidden: Cross-organisation data access is strictly prohibited.');
  }
  if (!hasPermission(actor, permission)) {
    throw new Error(`403 Forbidden: Role "${actor?.role ?? 'anonymous'}" lacks permission "${permission}".`);
  }
}

export function isWithinGeoScope(
  actor: OrganisationMember | null,
  recordGeo: { regionName?: string; countyName?: string; constituencyName?: string; wardName?: string },
): boolean {
  if (!actor) return false;
  if (
    actor.role === 'platform_super_admin' ||
    actor.role === 'organisation_admin' ||
    actor.role === 'national_coordinator'
  ) {
    return true;
  }
  const scope = actor.geoScope;
  if (!scope) return true;
  if (scope.regionName && recordGeo.regionName && scope.regionName !== recordGeo.regionName) return false;
  if (scope.countyName && recordGeo.countyName && scope.countyName !== recordGeo.countyName) return false;
  if (scope.constituencyName && recordGeo.constituencyName && scope.constituencyName !== recordGeo.constituencyName) {
    return false;
  }
  if (scope.wardName && recordGeo.wardName && scope.wardName !== recordGeo.wardName) return false;
  return true;
}
