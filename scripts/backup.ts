/**
 * Backup MySQL database + uploads folder.
 * Usage: npm run backup
 */
import { config } from "dotenv";
import { createBackup } from "../src/lib/backup";

config();

async function main() {
  const result = await createBackup("cli");
  console.log(
    `Backup written to backups/${result.id} (${result.sqlBytes} bytes SQL` +
      `${result.hasUploads ? `, ${result.uploadsBytes} bytes uploads` : ""})`,
  );
  if (result.pruned.length) {
    console.log(`Pruned old backups: ${result.pruned.join(", ")}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
