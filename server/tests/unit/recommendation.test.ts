import { describe, expect, it } from "vitest";

import {
  LocalRecommendationEngine,
  scoreRecommendationOffer,
} from "../../src/modules/recommendations/recommendation.engine.js";
import { buildRecommendationProfile } from "../../src/modules/recommendations/recommendation-profile.js";
import { RecommendationService } from "../../src/modules/recommendations/recommendation.service.js";
import type {
  RecommendationProfile,
  RecommendationRepository,
} from "../../src/modules/recommendations/recommendation.types.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";

const profile: RecommendationProfile = buildRecommendationProfile({
  explicitSkills: ["TypeScript"],
  preferredLocations: ["Paris"],
  contractTypes: ["CDI"],
  salaryMin: 45_000,
  remotePreference: "HYBRID",
  keywords: ["API"],
});

describe("local recommendation engine", () => {
  it("scores every profile criterion and explains the result", () => {
    const now = new Date("2026-07-23T10:00:00.000Z");
    const offer = makeOffer(23, {
      title: "API TypeScript Engineer",
      description: "Construire une API TypeScript",
    });
    const recommendation = scoreRecommendationOffer(profile, offer, now);

    expect(recommendation.score).toBe(47);
    expect(recommendation.reasons).toEqual([
      "Compétences alignées : TypeScript",
      "Localisation prioritaire : Paris",
      "Contrat compatible : CDI",
      "Salaire compatible avec le minimum de 45000 €",
      "Télétravail compatible : HYBRID",
      "Titre proche du profil : API",
      "Offre récente",
    ]);
  });

  it("removes offers without a match and sorts equal matches by date", async () => {
    const now = new Date("2026-07-23T10:00:00.000Z");
    const noMatch = makeOffer(1, {
      location: "Lille",
      contractType: "CDD",
      salaryMin: null,
      salaryMax: null,
      remoteMode: "ONSITE",
      description: "Aucun terme commun",
      skills: [],
    });
    const older = makeOffer(2, { description: "API" });
    const newer = makeOffer(3, { description: "API" });
    const recommendations = await new LocalRecommendationEngine(() => now).recommend(profile, [
      noMatch,
      older,
      newer,
    ]);

    expect(recommendations.map(({ offer }) => offer.id)).toEqual([newer.id, older.id]);
  });

  it("gives stronger rank to title and required skill matches than description-only matches", async () => {
    const now = new Date("2026-07-23T10:00:00.000Z");
    const strong = makeOffer(4, {
      title: "API Platform Engineer",
      skills: [{ isRequired: true, skill: { id: "skill-typescript", name: "TypeScript" } }],
    });
    const weak = makeOffer(5, {
      title: "Generalist Engineer",
      description: "API API API",
      skills: [],
    });
    const recommendations = await new LocalRecommendationEngine(() => now).recommend(profile, [
      weak,
      strong,
    ]);

    expect(recommendations.map(({ offer }) => offer.id)).toEqual([strong.id, weak.id]);
    expect(recommendations[0]?.score).toBeGreaterThan(recommendations[1]?.score ?? 0);
  });

  it("caches active candidates between requests and exposes performance metrics", async () => {
    const now = new Date("2026-07-23T10:00:00.000Z");
    const offer = makeOffer(23, { title: "API TypeScript Engineer" });
    let candidateCalls = 0;
    let clock = 0;
    const repository: RecommendationRepository = {
      findProfile: () => Promise.resolve(profile),
      findCandidates: (limit) => {
        candidateCalls += 1;
        return Promise.resolve([offer].slice(0, limit));
      },
    };
    const service = new RecommendationService(
      repository,
      new LocalRecommendationEngine(() => now),
      1_000,
      {
        candidateCacheTtlMs: 1_000,
        clock: () => clock,
        targetLatencyMs: 100,
      },
    );

    const first = await service.list("1", 1);
    clock += 10;
    const second = await service.list("1", 1);
    clock += 1_001;
    await service.list("1", 1);

    expect(candidateCalls).toBe(2);
    expect(first.meta.performance).toMatchObject({
      candidateCacheHit: false,
      candidateCount: 1,
      recommendationCount: 1,
      status: "normal",
    });
    expect(second.meta.performance).toMatchObject({ candidateCacheHit: true });
  });

  it("builds a calculable profile from explicit fields and user signals", () => {
    const favorite = makeOffer(4, {
      title: "React Platform Engineer",
      location: "Lyon",
      skills: [{ isRequired: true, skill: { id: "skill-react", name: "React" } }],
    });
    const application = makeOffer(5, {
      title: "Node.js API",
      skills: [{ isRequired: true, skill: { id: "skill-node", name: "Node.js" } }],
    });

    const computed = buildRecommendationProfile({
      explicitSkills: ["TypeScript"],
      userLocation: "Paris",
      favoriteOffers: [favorite],
      applicationOffers: [{ status: "INTERVIEW", offer: application }],
    });

    expect(computed.skills).toEqual(["TypeScript", "Node.js", "React"]);
    expect(computed.preferredLocations).toEqual(["Paris", "Lyon"]);
    expect(computed.computed.completeness).toBe("ready");
    expect(computed.computed.signals.skills[0]).toMatchObject({
      value: "TypeScript",
      sources: ["explicit"],
    });
    expect(computed.computed.signals.skills.some(({ sources }) => sources.includes("application"))).toBe(
      true,
    );
  });

  it("marks a profile with no exploitable signals as empty", () => {
    const computed = buildRecommendationProfile({});

    expect(computed.computed).toMatchObject({
      completeness: "empty",
      score: 0,
      missingFields: [
        "skills",
        "preferredLocations",
        "contractTypes",
        "salaryMin",
        "remotePreference",
        "keywords",
      ],
    });
  });
});
