-- CreateTable
CREATE TABLE `ComputerAsset` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `assetTag` VARCHAR(100) NULL,
    `department` VARCHAR(100) NULL,
    `location` VARCHAR(200) NULL,
    `ipAddress` VARCHAR(80) NULL,
    `username` VARCHAR(100) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ComputerAsset_name_idx`(`name`),
    INDEX `ComputerAsset_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SoftwareAsset` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `version` VARCHAR(80) NULL,
    `vendor` VARCHAR(150) NULL,
    `licenseKey` VARCHAR(255) NULL,
    `seats` INTEGER NULL,
    `expiresAt` DATETIME(3) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `SoftwareAsset_name_idx`(`name`),
    INDEX `SoftwareAsset_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CctvCamera` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `location` VARCHAR(200) NULL,
    `ipAddress` VARCHAR(80) NULL,
    `channel` VARCHAR(50) NULL,
    `nvrName` VARCHAR(150) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CctvCamera_name_idx`(`name`),
    INDEX `CctvCamera_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IotDevice` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `deviceType` VARCHAR(100) NULL,
    `location` VARCHAR(200) NULL,
    `ipAddress` VARCHAR(80) NULL,
    `macAddress` VARCHAR(50) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `IotDevice_name_idx`(`name`),
    INDEX `IotDevice_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
