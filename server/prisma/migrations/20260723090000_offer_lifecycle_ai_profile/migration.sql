-- AlterEnum
ALTER TABLE `JobOffer`
  MODIFY `status` ENUM('ACTIVE', 'EXPIRED', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- CreateTable
CREATE TABLE `JobOfferLifecycleEvent` (
    `id` CHAR(36) NOT NULL,
    `jobOfferId` CHAR(36) NOT NULL,
    `fromStatus` ENUM('ACTIVE', 'EXPIRED', 'ARCHIVED') NULL,
    `toStatus` ENUM('ACTIVE', 'EXPIRED', 'ARCHIVED') NOT NULL,
    `reason` ENUM('CREATED_FROM_INGESTION', 'REFRESHED_FROM_SOURCE', 'EXPIRED_BY_DATE', 'ARCHIVED_BY_RETENTION', 'REACTIVATED_BY_SOURCE') NOT NULL,
    `note` VARCHAR(255) NULL,
    `metadata` JSON NULL,
    `occurredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `JobOfferLifecycleEvent_jobOfferId_occurredAt_idx`(`jobOfferId`, `occurredAt`),
    INDEX `JobOfferLifecycleEvent_toStatus_occurredAt_idx`(`toStatus`, `occurredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `JobOffer_status_expiresAt_idx` ON `JobOffer`(`status`, `expiresAt`);

-- CreateIndex
CREATE INDEX `JobOffer_status_lastSeenAt_idx` ON `JobOffer`(`status`, `lastSeenAt`);

-- AddForeignKey
ALTER TABLE `JobOfferLifecycleEvent` ADD CONSTRAINT `JobOfferLifecycleEvent_jobOfferId_fkey` FOREIGN KEY (`jobOfferId`) REFERENCES `JobOffer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
