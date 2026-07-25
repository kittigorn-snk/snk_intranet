-- CreateTable
CREATE TABLE `CctvRequest` (
    `id` VARCHAR(191) NOT NULL,
    `requesterName` VARCHAR(100) NOT NULL,
    `employeeId` VARCHAR(50) NULL,
    `department` VARCHAR(100) NOT NULL,
    `position` VARCHAR(100) NOT NULL,
    `contact` VARCHAR(150) NOT NULL,
    `supervisorName` VARCHAR(100) NULL,
    `accessType` VARCHAR(30) NOT NULL,
    `cameraZone` VARCHAR(200) NOT NULL,
    `purpose` TEXT NOT NULL,
    `incidentRef` VARCHAR(100) NULL,
    `startAt` DATETIME(3) NOT NULL,
    `endAt` DATETIME(3) NOT NULL,
    `policyAccepted` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(20) NOT NULL DEFAULT 'new',
    `adminNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
