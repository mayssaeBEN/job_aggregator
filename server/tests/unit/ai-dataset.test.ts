import { describe, expect, it } from "vitest";

import { cleanDescription } from "../../src/modules/ingestion/description-cleaner.js";
import {
  buildAiDataset,
  buildAiDatasetItem,
  detectDatasetLanguage,
} from "../../src/modules/recommendations/ai-dataset.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";

describe("AI dataset preparation", () => {
  it("removes HTML, scripts, links, emails and call-to-action noise", () => {
    const cleaned = cleanDescription(`
      <style>.hidden { display: none }</style>
      <script>alert("noise")</script>
      <p>Nous développons une plateforme &amp; une API.</p>
      <p>Contact: jobs@example.com https://example.com/jobs/1</p>
      <p>Postuler maintenant</p>
    `);

    expect(cleaned).toBe("Nous développons une plateforme & une API. Contact:");
  });

  it("detects French and English while keeping uncertain text explicit", () => {
    expect(detectDatasetLanguage("Nous recherchons une personne pour travailler avec notre équipe.")).toBe(
      "fr",
    );
    expect(detectDatasetLanguage("We are looking for an engineer to work with our product team.")).toBe(
      "en",
    );
    expect(detectDatasetLanguage("Java TypeScript Docker Kubernetes")).toBe("unknown");
  });

  it("builds an exploitable item with non-sensitive metadata", () => {
    const item = buildAiDatasetItem(
      makeOffer(1, {
        title: "Développeur TypeScript",
        description:
          "<p>Nous recherchons une personne pour développer une API avec notre équipe produit.</p>",
      }),
    );

    expect(item).toMatchObject({
      status: "accepted",
      language: "fr",
      metadata: {
        title: "Développeur TypeScript",
        company: "Acme",
        skills: ["TypeScript"],
      },
    });
    expect(item).not.toHaveProperty("metadata.age");
    expect(item).not.toHaveProperty("metadata.gender");
  });

  it("traces a reason for every unusable description", () => {
    const empty = makeOffer(1, { description: "<p> </p>" });
    const short = makeOffer(2, { description: "Nous recrutons." });
    const unknown = makeOffer(3, {
      description: "Java TypeScript Docker Kubernetes PostgreSQL GraphQL Redis",
    });
    const dataset = buildAiDataset([empty, short, unknown]);

    expect(dataset.report).toEqual({
      total: 3,
      accepted: 0,
      rejected: 3,
      languages: { fr: 0, en: 0 },
      rejectionReasons: {
        DESCRIPTION_EMPTY: 1,
        DESCRIPTION_TOO_SHORT: 1,
        LANGUAGE_UNDETERMINED: 1,
      },
    });
  });
});
