export type OfferRecord = {
  id: string;
  title: string;
  location: string;
  contractType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  salaryPeriod: string;
  remoteMode: string;
  description: string;
  originalUrl: string;
  publishedAt: Date;
  expiresAt: Date | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  company: { id: string; name: string; logoUrl: string | null };
  source: { id: string; name: string };
  skills: Array<{ isRequired: boolean; skill: { id: string; name: string } }>;
};

export type OfferSort =
  | "date"
  | "date_desc"
  | "date_asc"
  | "salary"
  | "salary_desc"
  | "salary_asc"
  | "relevance";

export type OfferListQuery = {
  page: number;
  limit: number;
  search?: string | undefined;
  company?: string | undefined;
  location?: string | undefined;
  contractType?:
    | "CDI"
    | "CDD"
    | "FREELANCE"
    | "INTERNSHIP"
    | "APPRENTICESHIP"
    | "TEMPORARY"
    | "OTHER"
    | undefined;
  remote?: boolean | undefined;
  salaryMin?: number | undefined;
  skills?: string[] | undefined;
  source?: string | undefined;
  sort: OfferSort;
};

export type OfferPageOptions = Omit<OfferListQuery, "page" | "limit"> & {
  skip: number;
  take: number;
};

export interface OfferRepository {
  findPage(options: OfferPageOptions): Promise<{ offers: OfferRecord[]; total: number }>;
  findById(id: string): Promise<OfferRecord | null>;
}
