import "dotenv/config";

import { createHash } from "node:crypto";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { hash } from "argon2";

import {
  ApplicationStatus,
  ContractType,
  PrismaClient,
  RemoteMode,
  UserRole,
} from "../src/generated/prisma/client.js";

function requireEnvironmentValue(name: "DATABASE_URL" | "SEED_USER_PASSWORD", minLength = 1) {
  const value = process.env[name];

  if (!value || value.length < minLength) {
    throw new Error(`${name} must contain at least ${minLength} characters`);
  }

  return value;
}

const databaseUrl = requireEnvironmentValue("DATABASE_URL");
const seedUserPassword = requireEnvironmentValue("SEED_USER_PASSWORD", 12);

const adapter = new PrismaMariaDb(databaseUrl, {
  database: new URL(databaseUrl).pathname.slice(1),
});
const prisma = new PrismaClient({ adapter });

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  const passwordHash = await hash(seedUserPassword);

  const [, walid, mathias, teddy] = await Promise.all([
    prisma.user.upsert({
      where: { email: "admin.1@epitech.eu" },
      update: {
        name: "Admin Epitech",
        passwordHash,
        role: UserRole.ADMIN,
      },
      create: {
        email: "admin.1@epitech.eu",
        name: "Admin Epitech",
        location: "Paris",
        passwordHash,
        role: UserRole.ADMIN,
      },
    }),
    prisma.user.upsert({
      where: { email: "walid.demo@example.com" },
      update: { passwordHash },
      create: { email: "walid.demo@example.com", name: "Walid Demo", location: "Paris", passwordHash },
    }),
    prisma.user.upsert({
      where: { email: "mathias.demo@example.com" },
      update: { passwordHash },
      create: { email: "mathias.demo@example.com", name: "Mathias Demo", location: "Lyon", passwordHash },
    }),
    prisma.user.upsert({
      where: { email: "teddy.demo@example.com" },
      update: { passwordHash },
      create: { email: "teddy.demo@example.com", name: "Teddy Demo", location: "Paris", passwordHash },
    }),
  ]);

  const [welcomeSource, publicJobsSource] = await Promise.all([
    prisma.source.upsert({
      where: { name: "Welcome to the Jungle" },
      update: {},
      create: { name: "Welcome to the Jungle", baseUrl: "https://www.welcometothejungle.com" },
    }),
    prisma.source.upsert({
      where: { name: "France Travail" },
      update: {},
      create: { name: "France Travail", baseUrl: "https://www.francetravail.fr" },
    }),
  ]);

  const companyNames = ["Acme Digital", "Blue Horizon", "Code Atelier"];
  const companies = await Promise.all(
    companyNames.map((name) =>
      prisma.company.upsert({
        where: { normalizedName: name.toLowerCase() },
        update: {},
        create: { name, normalizedName: name.toLowerCase() },
      }),
    ),
  );

  const skillNames = ["TypeScript", "Node.js", "React", "MySQL", "Docker", "Python"];
  const skills = await Promise.all(
    skillNames.map((name) =>
      prisma.skill.upsert({
        where: { normalizedName: name.toLowerCase() },
        update: {},
        create: { name, normalizedName: name.toLowerCase() },
      }),
    ),
  );

  const offers = [
    ["Backend TypeScript Engineer", "Paris", ContractType.CDI, RemoteMode.HYBRID, 48000, 62000],
    ["Frontend React Developer", "Lyon", ContractType.CDI, RemoteMode.REMOTE, 42000, 55000],
    ["Développeur Node.js", "Paris", ContractType.CDD, RemoteMode.HYBRID, 40000, 50000],
    ["Stage Data Python", "Bordeaux", ContractType.INTERNSHIP, RemoteMode.ONSITE, 12000, 15000],
    ["DevOps Docker", "Nantes", ContractType.FREELANCE, RemoteMode.REMOTE, 55000, 75000],
    ["Alternance Full Stack", "Paris", ContractType.APPRENTICESHIP, RemoteMode.HYBRID, 18000, 24000],
  ] as const;

  const seededOffers = [];
  for (const [index, offer] of offers.entries()) {
    const [title, location, contractType, remoteMode, salaryMin, salaryMax] = offer;
    const originalUrl = `https://jobs.example.com/offers/demo-${index + 1}`;
    seededOffers.push(
      await prisma.jobOffer.upsert({
        where: { canonicalUrlHash: digest(originalUrl) },
        update: {},
        create: {
          externalId: `demo-${index + 1}`,
          title,
          normalizedTitle: title.toLowerCase(),
          companyId: companies[index % companies.length]!.id,
          location,
          normalizedLocation: location.toLowerCase(),
          contractType,
          salaryMin,
          salaryMax,
          remoteMode,
          description: `${title} au sein d'une équipe produit. Offre fictive destinée au développement.`,
          originalUrl,
          canonicalUrlHash: digest(originalUrl),
          deduplicationKey: digest(`${title}|${companies[index % companies.length]!.name}|${location}`),
          sourceId: index % 2 === 0 ? welcomeSource.id : publicJobsSource.id,
          publishedAt: new Date(Date.now() - index * 86_400_000),
          skills: {
            create: [
              { skillId: skills[index % skills.length]!.id, isRequired: true },
              { skillId: skills[(index + 1) % skills.length]!.id },
            ],
          },
        },
      }),
    );
  }

  await prisma.userPreference.upsert({
    where: { userId: walid.id },
    update: {},
    create: {
      userId: walid.id,
      preferredLocations: ["Paris", "Remote"],
      contractTypes: [ContractType.CDI, ContractType.FREELANCE],
      salaryMin: 45000,
      remotePreference: RemoteMode.HYBRID,
      keywords: ["TypeScript", "Node.js", "API"],
    },
  });
  await prisma.userSkill.createMany({
    data: skills.slice(0, 4).map((skill) => ({ userId: walid.id, skillId: skill.id })),
    skipDuplicates: true,
  });
  await prisma.favorite.upsert({
    where: { userId_jobOfferId: { userId: mathias.id, jobOfferId: seededOffers[1]!.id } },
    update: {},
    create: { userId: mathias.id, jobOfferId: seededOffers[1]!.id },
  });
  await prisma.application.upsert({
    where: { userId_jobOfferId: { userId: teddy.id, jobOfferId: seededOffers[0]!.id } },
    update: {},
    create: {
      userId: teddy.id,
      jobOfferId: seededOffers[0]!.id,
      status: ApplicationStatus.APPLIED,
      appliedAt: new Date(),
      notes: "Candidature de démonstration",
    },
  });
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
