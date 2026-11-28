-- CreateTable
CREATE TABLE `User` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `location` VARCHAR(191) NULL,
    `role` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
    `sessionVersion` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    INDEX `User_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Company` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `normalizedName` VARCHAR(191) NOT NULL,
    `websiteUrl` VARCHAR(2048) NULL,
    `logoUrl` VARCHAR(2048) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Company_normalizedName_key`(`normalizedName`),
    INDEX `Company_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Source` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `baseUrl` VARCHAR(2048) NOT NULL,
    `lastSyncedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Source_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobOffer` (
    `id` CHAR(36) NOT NULL,
    `externalId` VARCHAR(191) NULL,
    `title` VARCHAR(255) NOT NULL,
    `normalizedTitle` VARCHAR(255) NOT NULL,
    `companyId` CHAR(36) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `normalizedLocation` VARCHAR(191) NOT NULL,
    `contractType` ENUM('CDI', 'CDD', 'FREELANCE', 'INTERNSHIP', 'APPRENTICESHIP', 'TEMPORARY', 'OTHER') NOT NULL,
    `salaryMin` INTEGER NULL,
    `salaryMax` INTEGER NULL,
    `salaryCurrency` CHAR(3) NOT NULL DEFAULT 'EUR',
    `salaryPeriod` ENUM('YEAR', 'MONTH', 'DAY', 'HOUR') NOT NULL DEFAULT 'YEAR',
    `remoteMode` ENUM('ONSITE', 'HYBRID', 'REMOTE', 'UNSPECIFIED') NOT NULL DEFAULT 'UNSPECIFIED',
    `description` LONGTEXT NOT NULL,
    `originalUrl` VARCHAR(2048) NOT NULL,
    `canonicalUrlHash` CHAR(64) NOT NULL,
    `deduplicationKey` CHAR(64) NOT NULL,
    `sourceId` CHAR(36) NOT NULL,
    `publishedAt` DATETIME(3) NOT NULL,
    `expiresAt` DATETIME(3) NULL,
    `status` ENUM('ACTIVE', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `JobOffer_canonicalUrlHash_key`(`canonicalUrlHash`),
    UNIQUE INDEX `JobOffer_deduplicationKey_key`(`deduplicationKey`),
    INDEX `JobOffer_status_publishedAt_idx`(`status`, `publishedAt`),
    INDEX `JobOffer_companyId_status_idx`(`companyId`, `status`),
    INDEX `JobOffer_normalizedLocation_contractType_status_idx`(`normalizedLocation`, `contractType`, `status`),
    INDEX `JobOffer_salaryMin_salaryMax_idx`(`salaryMin`, `salaryMax`),
    INDEX `JobOffer_remoteMode_status_idx`(`remoteMode`, `status`),
    INDEX `JobOffer_sourceId_status_idx`(`sourceId`, `status`),
    UNIQUE INDEX `JobOffer_sourceId_externalId_key`(`sourceId`, `externalId`),
    FULLTEXT INDEX `JobOffer_title_description_idx`(`title`, `description`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Skill` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `normalizedName` VARCHAR(120) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Skill_normalizedName_key`(`normalizedName`),
    INDEX `Skill_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobOfferSkill` (
    `jobOfferId` CHAR(36) NOT NULL,
    `skillId` CHAR(36) NOT NULL,
    `isRequired` BOOLEAN NOT NULL DEFAULT false,

    INDEX `JobOfferSkill_skillId_jobOfferId_idx`(`skillId`, `jobOfferId`),
    PRIMARY KEY (`jobOfferId`, `skillId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserSkill` (
    `userId` CHAR(36) NOT NULL,
    `skillId` CHAR(36) NOT NULL,

    INDEX `UserSkill_skillId_userId_idx`(`skillId`, `userId`),
    PRIMARY KEY (`userId`, `skillId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Favorite` (
    `userId` CHAR(36) NOT NULL,
    `jobOfferId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Favorite_jobOfferId_idx`(`jobOfferId`),
    INDEX `Favorite_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`userId`, `jobOfferId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Application` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `jobOfferId` CHAR(36) NOT NULL,
    `status` ENUM('TO_APPLY', 'APPLIED', 'INTERVIEW', 'ACCEPTED', 'REJECTED') NOT NULL DEFAULT 'TO_APPLY',
    `notes` TEXT NULL,
    `appliedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Application_userId_status_updatedAt_idx`(`userId`, `status`, `updatedAt`),
    INDEX `Application_jobOfferId_idx`(`jobOfferId`),
    UNIQUE INDEX `Application_userId_jobOfferId_key`(`userId`, `jobOfferId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserPreference` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `preferredLocations` JSON NULL,
    `contractTypes` JSON NULL,
    `salaryMin` INTEGER NULL,
    `remotePreference` ENUM('ONSITE', 'HYBRID', 'REMOTE', 'UNSPECIFIED') NULL,
    `keywords` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `UserPreference_userId_key`(`userId`),
    INDEX `UserPreference_salaryMin_remotePreference_idx`(`salaryMin`, `remotePreference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `JobOffer` ADD CONSTRAINT `JobOffer_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JobOffer` ADD CONSTRAINT `JobOffer_sourceId_fkey` FOREIGN KEY (`sourceId`) REFERENCES `Source`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JobOfferSkill` ADD CONSTRAINT `JobOfferSkill_jobOfferId_fkey` FOREIGN KEY (`jobOfferId`) REFERENCES `JobOffer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JobOfferSkill` ADD CONSTRAINT `JobOfferSkill_skillId_fkey` FOREIGN KEY (`skillId`) REFERENCES `Skill`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserSkill` ADD CONSTRAINT `UserSkill_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserSkill` ADD CONSTRAINT `UserSkill_skillId_fkey` FOREIGN KEY (`skillId`) REFERENCES `Skill`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Favorite` ADD CONSTRAINT `Favorite_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Favorite` ADD CONSTRAINT `Favorite_jobOfferId_fkey` FOREIGN KEY (`jobOfferId`) REFERENCES `JobOffer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Application` ADD CONSTRAINT `Application_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Application` ADD CONSTRAINT `Application_jobOfferId_fkey` FOREIGN KEY (`jobOfferId`) REFERENCES `JobOffer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserPreference` ADD CONSTRAINT `UserPreference_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
