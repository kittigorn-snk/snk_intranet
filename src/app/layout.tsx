import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { AppShell } from "@/components/layout/AppShell";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { clearSession, getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isStaffRole, permissionsForUser } from "@/lib/permissions";
import { isPasswordExpired } from "@/lib/password-history";
import { themeInitScript } from "@/lib/theme-script";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SNK Intranet",
  description: "Organization intranet for links, documents, announcements, and tutorials",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();
  let mustChangePassword = false;
  let activeSession = session;
  let permissions: ReturnType<typeof permissionsForUser> = [];

  if (session) {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        mustChangePassword: true,
        passwordChangedAt: true,
        isActive: true,
        role: true,
        sessionVersion: true,
        expiresAt: true,
        extraPermissions: true,
      },
    });

    if (
      !user ||
      !user.isActive ||
      !isStaffRole(user.role) ||
      user.sessionVersion !== session.sessionVersion ||
      (!!user.expiresAt && user.expiresAt.getTime() <= Date.now())
    ) {
      await clearSession();
      activeSession = null;
    } else {
      mustChangePassword =
        !!user.mustChangePassword || isPasswordExpired(user.passwordChangedAt);
      permissions = permissionsForUser(user);
      activeSession = {
        ...session,
        role: user.role,
        sessionVersion: user.sessionVersion,
      };
    }
  }

  return (
    <html lang="th" suppressHydrationWarning className="h-full">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${sourceSans.variable} ${sourceSerif.variable} min-h-full antialiased`}
      >
        <ThemeProvider>
          <LocaleProvider>
            <AppShell
              isAdmin={!!activeSession}
              adminUsername={activeSession?.username}
              adminRole={activeSession?.role}
              permissions={permissions}
              mustChangePassword={mustChangePassword}
            >
              {children}
            </AppShell>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
