import { AppError } from "../../utils/app-error.js";
import { normalizeText } from "../ingestion/normalization.js";
import type { UpdateProfileInput } from "./profile.schemas.js";
import type { ProfileRecord, ProfileRepository } from "./profile.types.js";

function serializeProfile(profile: ProfileRecord) {
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    location: profile.location,
    role: profile.role,
    skills: profile.skills,
    preferences: profile.preferences,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

function deduplicateSkills(skills: string[] | undefined) {
  if (!skills) return undefined;
  const unique = new Map<string, string>();
  for (const skill of skills) {
    const normalized = normalizeText(skill);
    if (!unique.has(normalized)) unique.set(normalized, skill);
  }
  return [...unique.values()];
}

export class ProfileService {
  constructor(private readonly repository: ProfileRepository) {}

  async get(userId: string) {
    const profile = await this.repository.findByUserId(userId);
    if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "Profile was not found");
    return { data: serializeProfile(profile) };
  }

  async update(userId: string, input: UpdateProfileInput) {
    const profile = await this.repository.update(userId, {
      ...input,
      ...(input.skills !== undefined ? { skills: deduplicateSkills(input.skills) } : {}),
    });
    if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "Profile was not found");
    return { data: serializeProfile(profile) };
  }
}
