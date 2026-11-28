import type { OfferRecord } from "../offers/offer.types.js";

export type AdminOfferStatus = "ACTIVE" | "ARCHIVED" | "EXPIRED";

export type AdminUserRecord = {
  id: string;
  email: string;
  name: string;
  location: string | null;
  role: "USER" | "ADMIN";
  createdAt: Date;
  updatedAt: Date;
};

export type AdminPageOptions = {
  skip: number;
  take: number;
};

export type AdminOfferPageOptions = AdminPageOptions & {
  status?: AdminOfferStatus | undefined;
};

export interface AdminRepository {
  findUsersPage(options: AdminPageOptions): Promise<{ users: AdminUserRecord[]; total: number }>;
  findOffersPage(
    options: AdminOfferPageOptions,
  ): Promise<{ offers: OfferRecord[]; total: number }>;
  updateOfferStatus(id: string, status: AdminOfferStatus): Promise<OfferRecord | null>;
}
