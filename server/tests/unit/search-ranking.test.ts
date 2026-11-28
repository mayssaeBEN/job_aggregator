import { describe, expect, it } from "vitest";

import {
  rankSearchResults,
  scoreSearchResult,
} from "../../src/modules/offers/search-ranking.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";

const now = new Date("2026-07-20T12:00:00.000Z");

describe("explainable search ranking", () => {
  it("weights title and skills more than the description", () => {
    const titleMatch = makeOffer(1, {
      title: "Développeur TypeScript",
      publishedAt: new Date("2026-07-19T12:00:00.000Z"),
    });
    const descriptionMatch = makeOffer(2, {
      title: "Développeur backend",
      description: "Nous utilisons TypeScript au quotidien.",
      publishedAt: new Date("2026-07-19T12:00:00.000Z"),
      skills: [],
    });

    expect(scoreSearchResult(titleMatch, "typescript", now).score).toBe(11);
    expect(scoreSearchResult(descriptionMatch, "typescript", now).score).toBe(3);
    expect(rankSearchResults([descriptionMatch, titleMatch], "typescript", now)[0]?.offer.id).toBe(
      titleMatch.id,
    );
  });

  it("returns reproducible reasons and excludes unrelated offers", () => {
    const matching = makeOffer(1, { title: "API Node.js", description: "TypeScript et REST" });
    const unrelated = makeOffer(2, {
      title: "Comptable",
      description: "Gestion de factures",
      skills: [],
    });
    const results = rankSearchResults([unrelated, matching], "node typescript", now);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      score: 10,
      reasons: ["title: node", "skills: typescript", "description: typescript"],
    });
  });
});
