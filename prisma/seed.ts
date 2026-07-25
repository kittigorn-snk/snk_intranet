import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { validatePasswordStrength } from "../src/lib/password-policy";

const prisma = new PrismaClient();

async function ensureAdminUser() {
  const username = (process.env.ADMIN_SEED_USERNAME || "man").trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD || "";

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    console.log(`Admin user "${username}" already exists — leaving password unchanged.`);
    return;
  }

  if (!password) {
    console.warn(
      `No admin user yet. Set ADMIN_SEED_PASSWORD in .env then run: npm run seed`,
    );
    return;
  }

  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    throw new Error(`ADMIN_SEED_PASSWORD is weak: ${strengthError}`);
  }

  await prisma.user.create({
    data: {
      username,
      passwordHash: await hashPassword(password),
      displayName: "Admin",
      role: "superadmin",
      isActive: true,
      mustChangePassword: true,
      passwordChangedAt: new Date(),
    },
  });

  console.log(
    `Created admin user "${username}". Change the password after first login.`,
  );
}

async function main() {
  await ensureAdminUser();

  const linkCount = await prisma.link.count();
  if (linkCount === 0) {
    await prisma.link.createMany({
      data: [
        {
          title: "Organization Website",
          url: "https://example.com",
          category: "General",
          description: "Public corporate website",
          sortOrder: 1,
        },
        {
          title: "Email Web Access",
          url: "https://mail.example.com",
          category: "IT Systems",
          description: "Webmail portal for staff",
          sortOrder: 1,
        },
        {
          title: "HR Self-Service",
          url: "https://hr.example.com",
          category: "HR",
          description: "Leave requests and employee profiles",
          sortOrder: 1,
        },
      ],
    });
  }

  const announcementCount = await prisma.announcement.count();
  if (announcementCount === 0) {
    await prisma.announcement.createMany({
      data: [
        {
          title: "Welcome to SNK Intranet",
          body: "This portal centralizes external links, documents, announcements, and training videos for staff. Use Admin Login to manage content.",
          isPinned: true,
        },
        {
          title: "Document Center is ready",
          body: "Administrators can upload PDF files for policies, forms, and internal manuals. Staff can browse and download them anytime.",
          isPinned: false,
        },
      ],
    });
  }

  const videoCount = await prisma.videoTutorial.count();
  if (videoCount === 0) {
    await prisma.videoTutorial.createMany({
      data: [
        {
          title: "Getting Started with Microsoft Excel",
          software: "Microsoft Excel",
          videoUrl: "https://www.youtube.com/watch?v=rwbho0CgEAE",
          embedUrl: "https://www.youtube.com/embed/rwbho0CgEAE",
          description: "Introductory spreadsheet skills for everyday office work.",
        },
        {
          title: "Outlook Calendar Basics",
          software: "Microsoft Outlook",
          videoUrl: "https://www.youtube.com/watch?v=3Qb_V9p0Q8c",
          embedUrl: "https://www.youtube.com/embed/3Qb_V9p0Q8c",
          description: "Schedule meetings and manage your calendar efficiently.",
        },
      ],
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
