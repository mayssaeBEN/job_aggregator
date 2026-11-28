import type { OfferRecord } from "../offers/offer.types.js";

export type ApplicationStatusValue =
  | "TO_APPLY"
  | "APPLIED"
  | "INTERVIEW"
  | "ACCEPTED"
  | "REJECTED";

export type ApplicationRecord = {
  id: string;
  status: ApplicationStatusValue;
  notes: string | null;
  appliedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  jobOffer: OfferRecord;
};

export type ApplicationWriteData = {
  status: ApplicationStatusValue;
  notes: string | null;
  appliedAt: Date | null;
};

export interface ApplicationRepository {
  list(userId: string): Promise<ApplicationRecord[]>;
  findById(userId: string, applicationId: string): Promise<ApplicationRecord | null>;
  add(
    userId: string,
    jobOfferId: string,
    data: ApplicationWriteData,
  ): Promise<ApplicationRecord | null>;
  update(
    userId: string,
    applicationId: string,
    data: Partial<ApplicationWriteData>,
  ): Promise<ApplicationRecord | null>;
  remove(userId: string, applicationId: string): Promise<boolean>;
}
