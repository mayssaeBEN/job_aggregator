import type { PrismaClient } from "../../generated/prisma/client.js";
import { JobOfferStatus } from "../../generated/prisma/client.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { OfferPageOptions, OfferRepository } from "./offer.types.js";
import { normalizeText } from "../ingestion/normalization.js";
import { searchTerms } from "./search-ranking.js";

export const offerInclude = {
  company: { select: { id: true, name: true, logoUrl: true } },
  source: { select: { id: true, name: true } },
  skills: {
    select: {
      isRequired: true,
      skill: { select: { id: true, name: true } },
    },
    orderBy: { skill: { name: "asc" } },
  },
} satisfies Prisma.JobOfferInclude;

export class PrismaOfferRepository implements OfferRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findPage(options: OfferPageOptions) {
    const {
      skip,
      take,
      search,
      company,
      location,
      contractType,
      remote,
      salaryMin,
      skills,
      source,
      sort,
    } = options;
    const and: Prisma.JobOfferWhereInput[] = [];
    if (search) {
      and.push(
        ...searchTerms(search).map((term) => ({
          OR: [
            { title: { contains: term } },
            { description: { contains: term } },
            { company: { name: { contains: term } } },
            { skills: { some: { skill: { normalizedName: { contains: term } } } } },
          ],
        })),
      );
    }
    if (company) and.push({ company: { name: { contains: company } } });
    if (location) and.push({ normalizedLocation: { contains: normalizeText(location) } });
    if (contractType) and.push({ contractType });
    if (remote !== undefined) {
      and.push({ remoteMode: remote ? { in: ["REMOTE", "HYBRID"] } : "ONSITE" });
    }
    if (salaryMin !== undefined) {
      and.push({
        OR: [
          { salaryMax: { gte: salaryMin } },
          { AND: [{ salaryMax: null }, { salaryMin: { gte: salaryMin } }] },
        ],
      });
    }
    if (skills) {
      and.push(
        ...skills.map((skill) => ({
          skills: { some: { skill: { normalizedName: normalizeText(skill) } } },
        })),
      );
    }
    if (source) and.push({ source: { name: { contains: source } } });

    const where: Prisma.JobOfferWhereInput = {
      status: JobOfferStatus.ACTIVE,
      ...(and.length > 0 ? { AND: and } : {}),
    };
    const orderBy: Prisma.JobOfferOrderByWithRelationInput[] = (() => {
      if (sort === "date_asc") return [{ publishedAt: "asc" }, { id: "asc" }];
      if (sort === "salary_asc") return [{ salaryMin: { sort: "asc", nulls: "last" } }, { id: "asc" }];
      if (sort === "salary" || sort === "salary_desc") {
        return [{ salaryMax: { sort: "desc", nulls: "last" } }, { id: "desc" }];
      }
      if (sort === "relevance" && search) {
        return [
          { _relevance: { fields: ["title", "description"], search, sort: "desc" } },
          { publishedAt: "desc" },
        ];
      }
      return [{ publishedAt: "desc" }, { id: "desc" }];
    })();

    const [offers, total] = await this.prisma.$transaction([
      this.prisma.jobOffer.findMany({
        where,
        include: offerInclude,
        orderBy,
        skip,
        take,
      }),
      this.prisma.jobOffer.count({ where }),
    ]);

    return { offers, total };
  }

  findById(id: string) {
    return this.prisma.jobOffer.findUnique({ where: { id }, include: offerInclude });
  }
}
