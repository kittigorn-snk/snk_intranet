# SNK Intranet

A simple organization intranet built with Next.js, Prisma, and MySQL.

## Features

- **External Links** — categorized shortcuts to websites and systems
- **Document Center** — upload, list, and download PDF files
- **Announcements** — news / PR board with pin support
- **Video Tutorials** — embed or link software training videos
- **Light / Dark mode** — formal navy theme with a top-bar toggle
- **Admin users** — username/password accounts with management UI

## Requirements

- Node.js 20+
- npm
- MySQL / MariaDB on localhost

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create the database and a dedicated app user (as MySQL root):

```bash
mysql -u root -p < scripts/setup-mysql-app-user.sql
```

Edit the password in that SQL file before running it (replace `CHANGE_THIS_DB_PASSWORD`).

3. Copy environment variables:

```bash
copy .env.example .env
```

Edit `.env`:

- `DATABASE_URL` — use the `snk_app` user (not root)
- `SESSION_SECRET` — long random string (48+ characters)
- `FORCE_HTTPS` — `true` in production behind a reverse proxy
- `ADMIN_SEED_USERNAME` / `ADMIN_SEED_PASSWORD` — only for first seed

4. Apply the schema:

```bash
npm run db:migrate
```

For local schema development that needs a Prisma shadow database, temporarily use a MySQL admin URL, then switch `.env` back to `snk_app`.

5. Seed sample content + first admin (if none exists):

```bash
npm run seed
```

6. Start the development server:

```bash
npm run dev
```

Open [http://localhost:3007](http://localhost:3007).

## Admin

1. Open **Admin Login**
2. Sign in with the seeded admin account
3. You will be required to **change password** on first login
4. Manage content and other admins under **Admin Users**
5. Logout when finished

Public visitors remain read-only.

Do not store real admin passwords in git or README. Keep them only in `.env` (local) or a secrets manager (production).

## Security

- Passwords hashed with bcrypt (cost 12)
- Session cookie: httpOnly + SameSite=Lax (+ Secure in production)
- Account lock after 5 failed attempts (15 minutes)
- IP login rate limit: 20 attempts / 15 minutes
- HTTPS redirect in production (`FORCE_HTTPS` / `NODE_ENV=production`) behind reverse proxy
- Dedicated MySQL user with rights limited to `snk_intranet`
- Password policy: min 8 chars, upper, lower, number, special character
- `mustChangePassword` forced after seed / admin password reset

## Admin notifications

When a new **WiFi**, **CCTV**, or **Feedback** request is submitted, active admins can receive alerts by **Email** and/or **Telegram**.

1. Configure server env:
   - `TELEGRAM_BOT_TOKEN`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `APP_BASE_URL` (link shown in the message)
2. Sign in as admin → **Notifications**
3. Enable Email and/or Telegram, fill address / Chat ID, then save
4. Use **Send test** to verify

Each admin chooses their own channels independently.

## Production

```bash
npm run build
npm run start
```

Deploy behind HTTPS (Nginx/IIS/Caddy) and set:

```env
FORCE_HTTPS=true
NODE_ENV=production
```

Uploaded PDFs are stored under `uploads/documents/` (gitignored).

## Backups

Privileged admins (`admin` / `superadmin`) can create and download SQL dumps from **Administration → Backups**. Each backup also copies the `uploads/` folder on the server.

```bash
npm run backup
```

Or schedule `npm run maintenance` (calls `POST /api/cron/backup` with `CRON_SECRET`). Set `MYSQLDUMP_PATH` if `mysqldump` is not on PATH. Old backups under `backups/` are pruned after `BACKUP_KEEP_DAYS` (default 14).

To restore a dump (stop the app first):

```bash
mysql -h HOST -P 3306 -u snk_app -p snk_intranet < backups/<id>/snk_intranet.sql
```
