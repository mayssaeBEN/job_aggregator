import { performance } from "node:perf_hooks";

import type { OfferRecord } from "../offers/offer.types.js";
import { LocalRecommendationEngine } from "./recommendation.engine.js";
import { buildRecommendationProfile } from "./recommendation-profile.js";
import { RecommendationService } from "./recommendation.service.js";
import type {
  RecommendationProfile,
  RecommendationRepository,
} from "./recommendation.types.js";

export type RecommendationBenchmarkOptions = {
  offers?: number | undefined;
  iterations?: number | undefined;
  candidateFetchDelayMs?: number | undefined;
};

export type RecommendationBenchmarkResult = {
  scenario: "without_candidate_cache" | "with_candidate_cache";
  iterations: number;
  offers: number;
  durationMs: number;
  candidateFetches: number;
  averageDurationMs: number;
};

function wait(durationMs: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

function makeBenchmarkOffer(index: number): OfferRecord {
  const date = new Date(`2026-07-${String((index % 28) + 1).padStart(2, "0")}T10:00:00.000Z`);
  const skill = index % 3 === 0 ? "React" : "TypeScript";
  return {
    id: `90000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `${skill} API Engineer ${index}`,
    location: index % 4 === 0 ? "Lyon" : "Paris",
    contractType: index % 5 === 0 ? "FREELANCE" : "CDI",
    salaryMin: 40_000 + (index % 10) * 1_000,
    salaryMax: 50_000 + (index % 10) * 1_000,
    salaryCurrency: "EUR",
    salaryPeriod: "YEAR",
    remoteMode: index % 2 === 0 ? "REMOTE" : "HYBRID",
    description: `Build reliable ${skill} APIs for product teams and customers.`,
    originalUrl: `https://benchmark.example.com/jobs/${index}`,
    publishedAt: date,
    expiresAt: null,
    status: "ACTIVE",
    createdAt: date,
    updatedAt: date,
    company: {
      id: "90000000-0000-4000-8000-000000000001",
      name: "Benchmark Corp",
      logoUrl: null,
    },
    source: { id: "90000000-0000-4000-8000-000000000002", name: "Benchmark" },
    skills: [
      {
        isRequired: true,
        skill: { id: `90000000-0000-4000-8001-${String(index).padStart(12, "0")}`, name: skill },
      },
    ],
  };
}

class BenchmarkRecommendationRepository implements RecommendationRepository {
  candidateFetches = 0;

  constructor(
    private readonly candidates: OfferRecord[],
    private readonly profile: RecommendationProfile,
    private readonly candidateFetchDelayMs: number,
  ) {}

  get candidateCount() {
    return this.candidates.length;
  }

  findProfile() {
    return Promise.resolve(this.profile);
  }

  async findCandidates(limit: number) {
    this.candidateFetches += 1;
    if (this.candidateFetchDelayMs > 0) await wait(this.candidateFetchDelayMs);
    return this.candidates.slice(0, limit);
  }
}

async function runScenario(input: {
  scenario: RecommendationBenchmarkResult["scenario"];
  repository: BenchmarkRecommendationRepository;
  iterations: number;
  candidateCacheTtlMs: number;
}) {
  const service = new RecommendationService(
    input.repository,
    new LocalRecommendationEngine(() => new Date("2026-07-28T10:00:00.000Z")),
    1_000,
    { candidateCacheTtlMs: input.candidateCacheTtlMs },
  );
  const startedAt = performance.now();
  for (let index = 0; index < input.iterations; index += 1) {
    await service.list("benchmark-user", 10);
  }
  const durationMs = Math.round((performance.now() - startedAt) * 10) / 10;

  return {
    scenario: input.scenario,
    iterations: input.iterations,
    offers: input.repository.candidateCount,
    durationMs,
    candidateFetches: input.repository.candidateFetches,
    averageDurationMs: Math.round((durationMs / input.iterations) * 10) / 10,
  };
}

export async function benchmarkRecommendationLatency(
  options: RecommendationBenchmarkOptions = {},
) {
  const offerCount = options.offers ?? 500;
  const iterations = options.iterations ?? 30;
  const candidateFetchDelayMs = options.candidateFetchDelayMs ?? 3;
  const candidates = Array.from({ length: offerCount }, (_item, index) => makeBenchmarkOffer(index + 1));
  const profile = buildRecommendationProfile({
    explicitSkills: ["TypeScript"],
    preferredLocations: ["Paris"],
    contractTypes: ["CDI"],
    salaryMin: 45_000,
    remotePreference: "REMOTE",
    keywords: ["API"],
  });

  const baselineRepository = new BenchmarkRecommendationRepository(
    candidates,
    profile,
    candidateFetchDelayMs,
  );
  const optimizedRepository = new BenchmarkRecommendationRepository(
    candidates,
    profile,
    candidateFetchDelayMs,
  );

  const before = await runScenario({
    scenario: "without_candidate_cache",
    repository: baselineRepository,
    iterations,
    candidateCacheTtlMs: 0,
  });
  const after = await runScenario({
    scenario: "with_candidate_cache",
    repository: optimizedRepository,
    iterations,
    candidateCacheTtlMs: 60_000,
  });

  return { before, after };
}
