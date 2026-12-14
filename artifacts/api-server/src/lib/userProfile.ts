import type { usersTable } from "@workspace/db";

type UserRow = typeof usersTable.$inferSelect;

function hasText(value: string | null): boolean {
  return Boolean(value?.trim());
}

export function getProfileCompletion(user: UserRow): number {
  const checks = [
    hasText(user.name),
    hasText(user.university),
    hasText(user.bio),
    hasText(user.department),
    hasText(user.year),
    hasText(user.section),
    hasText(user.studentType),
    user.lookingFor.length > 0,
    user.availability.length > 0,
    hasText(user.avatarUrl),
    user.interests.length > 0,
  ];

  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

// Allow-list public fields so future account settings stay private by default.
export function formatUserProfile(user: UserRow, self = false, friend = false) {
  const {
    id,
    name,
    university,
    bio,
    department,
    year,
    githubUrl,
    linkedinUrl,
    interests,
    lookingFor,
    availability,
    goals,
    isOnline,
  } = user;
  const avatarUrl = process.env.CIRCL_CAMPUS ? null : user.avatarUrl;
  if (!self && !friend && !user.discoverable) {
    return {
      id,
      name,
      university,
      avatarUrl,
      createdAt: user.createdAt.toISOString(),
      profileCompletion: 0,
      isOnline: false,
      interests: [],
      availability: [],
      lookingFor: [],
    };
  }
  return {
    id,
    name,
    university,
    bio,
    department,
    year,
    githubUrl,
    linkedinUrl,
    interests,
    lookingFor,
    availability,
    goals,
    avatarUrl,
    isOnline,
    section: self ? user.section : null,
    studentType: self ? user.studentType : null,
    profileCompletion: getProfileCompletion(user),
    createdAt: user.createdAt.toISOString(),
  };
}
