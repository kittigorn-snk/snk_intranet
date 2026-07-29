-- AlterTable
ALTER TABLE `ComputerAsset`
  ADD COLUMN `serialNumber` VARCHAR(100) NULL,
  ADD COLUMN `brand` VARCHAR(100) NULL,
  ADD COLUMN `model` VARCHAR(100) NULL,
  ADD COLUMN `hostname` VARCHAR(150) NULL,
  ADD COLUMN `macAddress` VARCHAR(50) NULL,
  ADD COLUMN `osName` VARCHAR(150) NULL,
  ADD COLUMN `assetCategory` VARCHAR(40) NULL,
  ADD COLUMN `dataClassification` VARCHAR(40) NULL,
  ADD COLUMN `ownerName` VARCHAR(150) NULL,
  ADD COLUMN `purchaseDate` DATETIME(3) NULL,
  ADD COLUMN `warrantyExpiry` DATETIME(3) NULL,
  ADD COLUMN `confidentiality` VARCHAR(20) NULL,
  ADD COLUMN `integrity` VARCHAR(20) NULL,
  ADD COLUMN `availability` VARCHAR(20) NULL,
  ADD COLUMN `overallRisk` VARCHAR(20) NULL,
  ADD COLUMN `riskControls` TEXT NULL,
  ADD COLUMN `riskNotes` TEXT NULL,
  ADD COLUMN `lastRiskAssessedAt` DATETIME(3) NULL,
  ADD COLUMN `riskAssessor` VARCHAR(150) NULL;

-- CreateIndex
CREATE INDEX `ComputerAsset_overallRisk_idx` ON `ComputerAsset`(`overallRisk`);

-- CreateIndex
CREATE INDEX `ComputerAsset_assetTag_idx` ON `ComputerAsset`(`assetTag`);
