-- Data cleansing before migrate (safe for snk_intranet app DB)
-- Run against source DB as snk_app (or admin).

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 1) Sessions: remove revoked + very stale idle sessions
DELETE FROM AdminSession
WHERE revokedAt IS NOT NULL
   OR lastSeenAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY);

-- 2) Invites: remove used or expired
DELETE FROM AdminInvite
WHERE usedAt IS NOT NULL
   OR expiresAt < UTC_TIMESTAMP();

-- 3) Unlock expired locks; clear stale failure counters when not locked
UPDATE User
SET lockedUntil = NULL
WHERE lockedUntil IS NOT NULL
  AND lockedUntil < UTC_TIMESTAMP();

UPDATE User
SET failedLoginAttempts = 0
WHERE lockedUntil IS NULL
  AND failedLoginAttempts > 0
  AND (lastLoginAt IS NULL OR lastLoginAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY));

-- 4) Trim whitespace on common string columns
UPDATE User SET
  username = TRIM(username),
  displayName = NULLIF(TRIM(displayName), ''),
  department = NULLIF(TRIM(department), ''),
  email = NULLIF(TRIM(LOWER(email)), ''),
  lastLoginIp = NULLIF(TRIM(lastLoginIp), '');

UPDATE Link SET
  title = TRIM(title),
  url = TRIM(url),
  category = NULLIF(TRIM(category), ''),
  description = NULLIF(TRIM(description), '');

UPDATE Announcement SET
  title = TRIM(title),
  body = TRIM(body);

UPDATE FaqItem SET
  question = TRIM(question),
  answer = TRIM(answer);

UPDATE VideoTutorial SET
  title = TRIM(title),
  description = NULLIF(TRIM(description), ''),
  videoUrl = NULLIF(TRIM(videoUrl), '');

UPDATE ComputerAsset SET
  name = TRIM(name),
  assetTag = NULLIF(TRIM(assetTag), ''),
  department = NULLIF(TRIM(department), ''),
  location = NULLIF(TRIM(location), ''),
  ipAddress = NULLIF(TRIM(ipAddress), ''),
  username = NULLIF(TRIM(username), ''),
  status = LOWER(TRIM(status)),
  notes = NULLIF(TRIM(notes), ''),
  serialNumber = NULLIF(TRIM(serialNumber), ''),
  brand = NULLIF(TRIM(brand), ''),
  model = NULLIF(TRIM(model), ''),
  hostname = NULLIF(TRIM(hostname), ''),
  macAddress = NULLIF(TRIM(macAddress), ''),
  osName = NULLIF(TRIM(osName), ''),
  ownerName = NULLIF(TRIM(ownerName), ''),
  riskAssessor = NULLIF(TRIM(riskAssessor), ''),
  riskControls = NULLIF(TRIM(riskControls), ''),
  riskNotes = NULLIF(TRIM(riskNotes), '');

UPDATE SoftwareAsset SET
  name = TRIM(name),
  department = NULLIF(TRIM(department), ''),
  version = NULLIF(TRIM(version), ''),
  vendor = NULLIF(TRIM(vendor), ''),
  licenseKey = NULLIF(TRIM(licenseKey), ''),
  status = LOWER(TRIM(status)),
  notes = NULLIF(TRIM(notes), '');

UPDATE CctvCamera SET
  name = TRIM(name),
  location = NULLIF(TRIM(location), ''),
  ipAddress = NULLIF(TRIM(ipAddress), ''),
  channel = NULLIF(TRIM(channel), ''),
  nvrName = NULLIF(TRIM(nvrName), ''),
  status = LOWER(TRIM(status)),
  notes = NULLIF(TRIM(notes), '');

UPDATE IotDevice SET
  name = TRIM(name),
  deviceType = NULLIF(TRIM(deviceType), ''),
  location = NULLIF(TRIM(location), ''),
  ipAddress = NULLIF(TRIM(ipAddress), ''),
  macAddress = NULLIF(TRIM(macAddress), ''),
  status = LOWER(TRIM(status)),
  notes = NULLIF(TRIM(notes), '');

-- 5) Drop orphan chat messages / empty threads (defensive; FK usually cascades)
DELETE m FROM ChatMessage m
LEFT JOIN ChatThread t ON t.id = m.threadId
WHERE t.id IS NULL;

DELETE t FROM ChatThread t
LEFT JOIN ChatMessage m ON m.threadId = t.id
WHERE m.id IS NULL
  AND t.updatedAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY);

-- 6) Retention-style cleanup (align with DATA_RETENTION_DAYS=180)
DELETE FROM AuditLog
WHERE createdAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 180 DAY);

DELETE FROM Feedback
WHERE createdAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 180 DAY);

DELETE FROM WifiRequest
WHERE createdAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 180 DAY);

DELETE FROM CctvRequest
WHERE createdAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 180 DAY);

DELETE FROM NotificationDigest
WHERE createdAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 180 DAY);
