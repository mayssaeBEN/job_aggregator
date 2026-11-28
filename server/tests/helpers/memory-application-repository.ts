import type {
  ApplicationRecord,
  ApplicationRepository,
  ApplicationWriteData,
} from "../../src/modules/applications/application.types.js";
import type { OfferRecord } from "../../src/modules/offers/offer.types.js";

export class MemoryApplicationRepository implements ApplicationRepository {
  private readonly applications = new Map<string, ApplicationRecord & { userId: string }>();
  private nextId = 1;

  constructor(private readonly offers: OfferRecord[]) {}

  list(userId: string) {
    return Promise.resolve(
      [...this.applications.values()]
        .filter((application) => application.userId === userId)
        .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime()),
    );
  }

  findById(userId: string, applicationId: string) {
    const application = this.applications.get(applicationId);
    return Promise.resolve(application?.userId === userId ? application : null);
  }

  add(userId: string, jobOfferId: string, data: ApplicationWriteData) {
    const offer = this.offers.find(({ id }) => id === jobOfferId);
    if (!offer) return Promise.resolve(null);
    const existing = [...this.applications.values()].find(
      (application) => application.userId === userId && application.jobOffer.id === jobOfferId,
    );
    if (existing) return Promise.resolve(existing);

    const now = new Date();
    const application = {
      id: `40000000-0000-4000-8000-${String(this.nextId++).padStart(12, "0")}`,
      userId,
      ...data,
      createdAt: now,
      updatedAt: now,
      jobOffer: offer,
    };
    this.applications.set(application.id, application);
    return Promise.resolve(application);
  }

  update(userId: string, applicationId: string, data: Partial<ApplicationWriteData>) {
    const current = this.applications.get(applicationId);
    if (!current || current.userId !== userId) return Promise.resolve(null);
    const updated = { ...current, ...data, updatedAt: new Date() };
    this.applications.set(applicationId, updated);
    return Promise.resolve(updated);
  }

  remove(userId: string, applicationId: string) {
    const current = this.applications.get(applicationId);
    if (!current || current.userId !== userId) return Promise.resolve(false);
    this.applications.delete(applicationId);
    return Promise.resolve(true);
  }
}
