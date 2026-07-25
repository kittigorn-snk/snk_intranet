-- AlterTable
ALTER TABLE `User` ADD COLUMN `email` VARCHAR(150) NULL,
    ADD COLUMN `telegramChatId` VARCHAR(50) NULL,
    ADD COLUMN `notifyEmail` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `notifyTelegram` BOOLEAN NOT NULL DEFAULT false;
