-- AlterTable
ALTER TABLE `SoftwareAsset` ADD COLUMN `department` VARCHAR(100) NULL;

-- CreateIndex
CREATE INDEX `SoftwareAsset_department_idx` ON `SoftwareAsset`(`department`);
