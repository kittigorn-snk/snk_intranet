-- CreateTable
CREATE TABLE `AppSetting` (
    `key` VARCHAR(80) NOT NULL,
    `value` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Default: password only (admins can opt into password+2FA via settings)
INSERT INTO `AppSetting` (`key`, `value`, `updatedAt`)
VALUES ('admin_login_mode', 'password', CURRENT_TIMESTAMP(3));
