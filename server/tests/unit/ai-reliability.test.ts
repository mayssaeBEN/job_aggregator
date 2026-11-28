import { describe, expect, it } from "vitest";

import { LocalRecommendationEngine } from "../../src/modules/recommendations/recommendation.engine.js";
import { buildRecommendationProfile } from "../../src/modules/recommendations/recommendation-profile.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";

describe("AI reliability and bias boundaries", () => {
  it("ignores sensitive attributes that are not part of the profile contract", () => {
    const standardInput = {
      explicitSkills: ["TypeScript"],
      preferredLocations: ["Paris"],
      contractTypes: ["CDI"],
    };
    const inputWithSensitiveFields = {
      ...standardInput,
      age: 24,
      gender: "female",
      ethnicity: "not-used",
      disability: true,
    };

    expect(buildRecommendationProfile(inputWithSensitiveFields)).toEqual(
      buildRecommendationProfile(standardInput),
    );
  });

  it("does not change ranking because a description mentions sensitive attributes", async () => {
    const profile = buildRecommendationProfile({ explicitSkills: ["TypeScript"] });
    const neutral = makeOffer(1, {
      title: "TypeScript Engineer",
      description: "We build reliable software products for customers around the world.",
      publishedAt: new Date("2026-07-25T08:00:00.000Z"),
    });
    const sensitiveText = makeOffer(2, {
      title: neutral.title,
      description:
        "We welcome candidates of every age, gender, ethnicity, religion and disability.",
      publishedAt: neutral.publishedAt,
    });
    const results = await new LocalRecommendationEngine(
      () => new Date("2026-07-26T08:00:00.000Z"),
    ).recommend(profile, [neutral, sensitiveText]);

    expect(results).toHaveLength(2);
    expect(results[0]?.score).toBe(results[1]?.score);
    expect(results.flatMap(({ reasons }) => reasons).join(" ")).not.toMatch(
      /age|gender|ethnicity|religion|disability/i,
    );
  });

  it("handles missing salary, remote mode and skills without throwing", async () => {
    const profile = buildRecommendationProfile({
      preferredLocations: ["Paris"],
      salaryMin: 45_000,
      remotePreference: "REMOTE",
    });
    const incomplete = makeOffer(1, {
      salaryMin: null,
      salaryMax: null,
      remoteMode: "UNSPECIFIED",
      skills: [],
    });

    const results = await new LocalRecommendationEngine(
      () => new Date("2026-07-26T08:00:00.000Z"),
    ).recommend(
        profile,
        [incomplete],
      );

    expect(results).toHaveLength(1);
    expect(results[0]?.offer).toBe(incomplete);
    expect(results[0]?.score).toBeGreaterThan(0);
    expect(results[0]?.reasons).toContain("Localisation prioritaire : Paris");
  });
});
