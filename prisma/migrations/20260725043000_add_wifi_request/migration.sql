-- CreateTable
CREATE TABLE `WifiRequest` (
    `id` VARCHAR(191) NOT NULL,
    `requesterName` VARCHAR(100) NOT NULL,
    `department` VARCHAR(100) NOT NULL,
    `contact` VARCHAR(150) NOT NULL,
    `guestName` VARCHAR(150) NULL,
    `deviceType` VARCHAR(30) NOT NULL,
    `deviceCount` INTEGER NOT NULL DEFAULT 1,
    `purpose` TEXT NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'new',
    `adminNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
