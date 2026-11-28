import { describe, expect, it } from "vitest";

import { arbeitnowAdapter } from "../../src/modules/ingestion/adapters/arbeitnow.adapter.js";
import { remotiveAdapter } from "../../src/modules/ingestion/adapters/remotive.adapter.js";
import { createWeloveDevsAdapter } from "../../src/modules/ingestion/adapters/welovedevs.adapter.js";
import { collectedOfferSchema } from "../../src/modules/ingestion/ingestion.schemas.js";

describe("public job source adapters", () => {
  it("maps Remotive jobs to the shared offer contract", () => {
    const page = remotiveAdapter.parsePage({
      jobs: [
        {
          id: 42,
          url: "https://remotive.com/remote-jobs/software-dev/typescript-engineer-42",
          title: "TypeScript Engineer",
          company_name: "Remote Corp",
          candidate_required_location: "Europe",
          job_type: "full_time",
          publication_date: "2026-07-20T10:00:00+00:00",
          description: "<p>Build reliable Node.js APIs with TypeScript.</p>",
          tags: ["Node.js", "TypeScript"],
        },
      ],
    });

    expect(page.nextCursor).toBeNull();
    expect(collectedOfferSchema.parse(page.items[0])).toMatchObject({
      externalId: "42",
      contractType: "CDI",
      remoteMode: "REMOTE",
      description: "Build reliable Node.js APIs with TypeScript.",
      source: { name: "Remotive" },
    });
  });

  it("normalizes Remotive dates without an explicit timezone", () => {
    const page = remotiveAdapter.parsePage({
      jobs: [
        {
          id: "local-date",
          url: "https://remotive.com/remote-jobs/software-dev/backend-engineer",
          title: "Backend Engineer",
          company_name: "Remote Corp",
          candidate_required_location: "Worldwide",
          job_type: "full_time",
          publication_date: "2026-07-16T13:28:02",
          description: "Build reliable backend applications for international customers.",
          tags: [],
        },
      ],
    });

    expect(page.items[0]?.publishedAt).toBe("2026-07-16T13:28:02.000Z");
    expect(() => collectedOfferSchema.parse(page.items[0])).not.toThrow();
  });

  it("maps Arbeitnow jobs and keeps its pagination cursor", () => {
    const page = arbeitnowAdapter.parsePage({
      data: [
        {
          slug: "backend-engineer-1",
          company_name: "Berlin Tech",
          title: "Backend Engineer",
          description: "<p>Develop and maintain a modern backend platform.</p>",
          remote: false,
          url: "https://www.arbeitnow.com/jobs/backend-engineer-1",
          tags: ["Docker", "Python"],
          job_types: ["full-time"],
          location: "Berlin",
          created_at: 1_774_166_400,
        },
      ],
      links: { next: "https://www.arbeitnow.com/api/job-board-api?page=2" },
    });

    expect(page.nextCursor).toBe("https://www.arbeitnow.com/api/job-board-api?page=2");
    expect(collectedOfferSchema.parse(page.items[0])).toMatchObject({
      externalId: "backend-engineer-1",
      location: "Berlin",
      contractType: "CDI",
      remoteMode: "ONSITE",
      source: { name: "Arbeitnow" },
    });
  });

  it("maps WeLoveDevs jobs and keeps its numbered pagination cursor", () => {
    const adapter = createWeloveDevsAdapter("test-api-key");
    const page = adapter.parsePage(
      {
        totalCount: 150,
        values: [
          {
            id: "wld-42",
            title: "Développeuse TypeScript &amp; Node.js &#39;Senior&#39;",
            rawDescription:
              "<p>Construire des applications TypeScript fiables avec une équipe produit.</p>",
            url: "https://welovedevs.com/app/job/typescript-42",
            publishDate: 1_774_166_400_000_000,
            contractTypes: ["permanent"],
            formattedPlaces: ["Paris &amp; proche banlieue"],
            skillsList: [
              { name: "TypeScript", value: 0.9 },
              { name: "Node.js &amp; API", value: 0.5 },
            ],
            smallCompany: { companyName: "Tech &amp; Good" },
            details: {
              acceptRemote: "yes",
              remotePolicy: { daysPerWeek: 2, frequency: "partial" },
              salary: {
                currency: "EUR",
                min: 48_000,
                max: 60_000,
                recurrence: "year",
              },
            },
          },
        ],
      },
      null,
    );

    expect(page.nextCursor).toBe("1");
    expect(collectedOfferSchema.parse(page.items[0])).toMatchObject({
      externalId: "wld-42",
      title: "Développeuse TypeScript & Node.js 'Senior'",
      company: { name: "Tech & Good" },
      location: "Paris & proche banlieue",
      contractType: "CDI",
      salaryMin: 48_000,
      salaryMax: 60_000,
      remoteMode: "HYBRID",
      source: { name: "WeLoveDevs" },
      skills: [
        { name: "TypeScript", isRequired: true },
        { name: "Node.js & API", isRequired: false },
      ],
    });
  });

  it("adds the WeLoveDevs API key without putting it in the URL", () => {
    const adapter = createWeloveDevsAdapter("private-test-key");

    expect(adapter.buildUrl(null).toString()).toBe(
      "https://epi-api.welovedevs.com/v1?page=0&size=100",
    );
    expect(adapter.buildUrl("2").toString()).toBe(
      "https://epi-api.welovedevs.com/v1?page=2&size=100",
    );
    expect(new Headers(adapter.buildRequestInit?.().headers).get("X-API-Key")).toBe(
      "private-test-key",
    );
    expect(adapter.buildUrl(null).toString()).not.toContain("private-test-key");
  });

  it("refuses to create a WeLoveDevs adapter without a key", () => {
    expect(() => createWeloveDevsAdapter("  ")).toThrow(
      "WELOVEDEVS_API_KEY is required",
    );
  });
});
