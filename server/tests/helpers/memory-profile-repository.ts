import type {
  ProfileRecord,
  ProfileRepository,
  ProfileUpdate,
} from "../../src/modules/profile/profile.types.js";

function makeProfile(id: string): ProfileRecord {
  const now = new Date("2026-07-17T10:00:00.000Z");
  return {
    id,
    email: `user-${id}@example.com`,
    name: `User ${id}`,
    location: null,
    role: "USER",
    createdAt: now,
    updatedAt: now,
    skills: [],
    preferences: {
      preferredLocations: [],
      contractTypes: [],
      salaryMin: null,
      remotePreference: null,
      keywords: [],
    },
  };
}

export class MemoryProfileRepository implements ProfileRepository {
  private readonly profiles = new Map<string, ProfileRecord>([
    ["1", makeProfile("1")],
    ["2", makeProfile("2")],
  ]);

  findByUserId(userId: string) {
    return Promise.resolve(this.profiles.get(userId) ?? null);
  }

  update(userId: string, data: ProfileUpdate) {
    const current = this.profiles.get(userId);
    if (!current) return Promise.resolve(null);
    const preferences = data.preferences;
    const updated: ProfileRecord = {
      ...current,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
      ...(data.skills !== undefined
        ? {
            skills: data.skills.map((name, index) => ({
              id: `50000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
              name,
            })),
          }
        : {}),
      preferences: {
        ...current.preferences,
        ...(preferences?.preferredLocations !== undefined
          ? { preferredLocations: preferences.preferredLocations }
          : {}),
        ...(preferences?.contractTypes !== undefined
          ? { contractTypes: preferences.contractTypes }
          : {}),
        ...(preferences?.salaryMin !== undefined ? { salaryMin: preferences.salaryMin } : {}),
        ...(preferences?.remotePreference !== undefined
          ? { remotePreference: preferences.remotePreference }
          : {}),
        ...(preferences?.keywords !== undefined ? { keywords: preferences.keywords } : {}),
      },
      updatedAt: new Date(),
    };
    this.profiles.set(userId, updated);
    return Promise.resolve(updated);
  }
}
