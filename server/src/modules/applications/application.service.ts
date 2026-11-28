import { AppError } from "../../utils/app-error.js";
import { serializeOffer } from "../offers/offer.service.js";
import type {
  ApplicationRecord,
  ApplicationRepository,
  ApplicationStatusValue,
} from "./application.types.js";

function serializeApplication(application: ApplicationRecord) {
  return {
    id: application.id,
    status: application.status,
    notes: application.notes,
    appliedAt: application.appliedAt?.toISOString() ?? null,
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
    offer: serializeOffer(application.jobOffer),
  };
}

function appliedAtFor(status: ApplicationStatusValue, current: Date | null = null) {
  return status === "TO_APPLY" ? null : (current ?? new Date());
}

export class ApplicationService {
  constructor(private readonly repository: ApplicationRepository) {}

  async list(userId: string) {
    return { data: (await this.repository.list(userId)).map(serializeApplication) };
  }

  async add(
    userId: string,
    input: { offerId: string; status: ApplicationStatusValue; notes: string | null },
  ) {
    const application = await this.repository.add(userId, input.offerId, {
      status: input.status,
      notes: input.notes,
      appliedAt: appliedAtFor(input.status),
    });
    if (!application) throw new AppError(404, "OFFER_NOT_FOUND", "Job offer was not found");
    return { data: serializeApplication(application) };
  }

  async update(
    userId: string,
    applicationId: string,
    input: { status?: ApplicationStatusValue | undefined; notes?: string | null | undefined },
  ) {
    const current = await this.repository.findById(userId, applicationId);
    if (!current) {
      throw new AppError(404, "APPLICATION_NOT_FOUND", "Application was not found");
    }
    const data = {
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined
        ? { status: input.status, appliedAt: appliedAtFor(input.status, current.appliedAt) }
        : {}),
    };
    const application = await this.repository.update(userId, applicationId, data);
    if (!application) {
      throw new AppError(404, "APPLICATION_NOT_FOUND", "Application was not found");
    }
    return { data: serializeApplication(application) };
  }

  async remove(userId: string, applicationId: string) {
    if (!(await this.repository.remove(userId, applicationId))) {
      throw new AppError(404, "APPLICATION_NOT_FOUND", "Application was not found");
    }
  }
}
