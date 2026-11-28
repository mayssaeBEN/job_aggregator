import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import { normalizeText } from "../ingestion/normalization.js";
import type {
  ContractTypeValue,
  ProfileRecord,
  ProfileRepository,
  ProfileUpdate,
} from "./profile.types.js";

const profileInclude = {
  skills: {
    select: { skill: { select: { id: true, name: true } } },
    orderBy: { skill: { name: "asc" } },
  },
  preference: true,
} satisfies Prisma.UserInclude;

type StoredProfile = Prisma.UserGetPayload<{ include: typeof profileInclude }>;

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

const contractTypes = new Set<ContractTypeValue>([
  "CDI",
  "CDD",
  "FREELANCE",
  "INTERNSHIP",
  "APPRENTICESHIP",
  "TEMPORARY",
  "OTHER",
]);

function storedContractTypes(value: unknown): ContractTypeValue[] {
  return stringArray(value).filter((item): item is ContractTypeValue =>
    contractTypes.has(item as ContractTypeValue),
  );
}

function toProfile(user: StoredProfile): ProfileRecord {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    location: user.location,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    skills: user.skills.map(({ skill }) => skill),
    preferences: {
      preferredLocations: stringArray(user.preference?.preferredLocations),
      contractTypes: storedContractTypes(user.preference?.contractTypes),
      salaryMin: user.preference?.salaryMin ?? null,
      remotePreference: user.preference?.remotePreference ?? null,
      keywords: stringArray(user.preference?.keywords),
    },
  };
}

export class PrismaProfileRepository implements ProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByUserId(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: profileInclude });
    return user ? toProfile(user) : null;
  }

  async update(userId: string, data: ProfileUpdate) {
    return this.prisma.$transaction(async (transaction) => {
      const exists = await transaction.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!exists) return null;

      if (data.name !== undefined || data.location !== undefined) {
        await transaction.user.update({
          where: { id: userId },
          data: {
            ...(data.name !== undefined ? { name: data.name } : {}),
            ...(data.location !== undefined ? { location: data.location } : {}),
          },
        });
      }
      if (data.skills !== undefined) await this.replaceSkills(transaction, userId, data.skills);
      if (data.preferences !== undefined) {
        const preferences = data.preferences;
        const preferenceData = {
          ...(preferences.preferredLocations !== undefined
            ? { preferredLocations: preferences.preferredLocations }
            : {}),
          ...(preferences.contractTypes !== undefined
            ? { contractTypes: preferences.contractTypes }
            : {}),
          ...(preferences.salaryMin !== undefined ? { salaryMin: preferences.salaryMin } : {}),
          ...(preferences.remotePreference !== undefined
            ? { remotePreference: preferences.remotePreference }
            : {}),
          ...(preferences.keywords !== undefined ? { keywords: preferences.keywords } : {}),
        };
        await transaction.userPreference.upsert({
          where: { userId },
          create: { userId, ...preferenceData },
          update: preferenceData,
        });
      }

      return toProfile(
        await transaction.user.findUniqueOrThrow({ where: { id: userId }, include: profileInclude }),
      );
    });
  }

  private async replaceSkills(transaction: Prisma.TransactionClient, userId: string, names: string[]) {
    const skills = await Promise.all(
      names.map((name) =>
        transaction.skill.upsert({
          where: { normalizedName: normalizeText(name) },
          create: { name, normalizedName: normalizeText(name) },
          update: {},
          select: { id: true },
        }),
      ),
    );
    await transaction.userSkill.deleteMany({ where: { userId } });
    if (skills.length > 0) {
      await transaction.userSkill.createMany({
        data: skills.map(({ id: skillId }) => ({ userId, skillId })),
        skipDuplicates: true,
      });
    }
  }
}
