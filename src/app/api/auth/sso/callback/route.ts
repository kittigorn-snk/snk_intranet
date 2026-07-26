import { cookies } from "next/headers";
import { createSession, createTwoFactorPending } from "@/lib/auth";
import {
  getAdminLoginMode,
  isPrivilegedAdminRole,
} from "@/lib/auth-settings";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isStaffRole } from "@/lib/permissions";
import { exchangeCode, fetchUserInfo, isSsoEnabled } from "@/lib/sso";
import { getClientIp } from "@/lib/rate-limit";

function appBaseUrl() {
  return (process.env.APP_BASE_URL || "http://localhost:3007").replace(/\/$/, "");
}

export async function GET(request: Request) {
  if (!isSsoEnabled()) {
    return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_disabled`);
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const err = url.searchParams.get("error");

  if (err || !code || !state) {
    return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_denied`);
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get("snk_sso_pkce")?.value;
  cookieStore.delete("snk_sso_pkce");
  if (!raw) {
    return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_state`);
  }

  let pkce: { verifier: string; state: string };
  try {
    pkce = JSON.parse(raw) as { verifier: string; state: string };
  } catch {
    return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_state`);
  }

  if (pkce.state !== state) {
    return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_state`);
  }

  try {
    const tokens = await exchangeCode({ code, verifier: pkce.verifier });
    const info = await fetchUserInfo(tokens.access_token);
    const email = info.email?.trim().toLowerCase();
    const externalId = info.sub;
    if (!externalId) {
      return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_profile`);
    }

    let identity = await prisma.userSsoIdentity.findUnique({
      where: {
        provider_externalId: {
          provider: "oidc",
          externalId,
        },
      },
    });

    let user =
      identity
        ? await prisma.user.findUnique({ where: { id: identity.userId } })
        : email
          ? await prisma.user.findFirst({
              where: { email: { equals: email } },
            })
          : null;

    if (!user || !user.isActive || !isStaffRole(user.role)) {
      return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_no_user`);
    }

    if (user.expiresAt && user.expiresAt.getTime() <= Date.now()) {
      return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_expired`);
    }

    if (!identity) {
      identity = await prisma.userSsoIdentity.create({
        data: {
          userId: user.id,
          provider: "oidc",
          externalId,
          email: email || null,
        },
      });
    }

    const ip = getClientIp(request);
    const ua = request.headers.get("user-agent") || undefined;
    const loginMode = await getAdminLoginMode();
    const privileged = isPrivilegedAdminRole(user.role);
    const hasTotp = !!(user.totpEnabled && user.totpSecret);
    const requireOtp = privileged ? loginMode === "password_2fa" : hasTotp;

    if (requireOtp && hasTotp) {
      await createTwoFactorPending(user.id);
      void writeAuditLog({
        actor: {
          userId: user.id,
          username: user.username,
          role: user.role,
          sessionVersion: user.sessionVersion,
        },
        action: "auth.login.sso.2fa_pending",
        entity: "User",
        entityId: user.id,
        summary: `SSO login pending 2FA: ${user.username}`,
        ip,
      });
      return Response.redirect(`${appBaseUrl()}/admin/login?needs2fa=1`);
    }

    await createSession(
      {
        userId: user.id,
        username: user.username,
        role: user.role,
        sessionVersion: user.sessionVersion,
      },
      { ip, userAgent: ua },
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), lastLoginIp: ip.slice(0, 80) },
    });

    void writeAuditLog({
      actor: {
        userId: user.id,
        username: user.username,
        role: user.role,
        sessionVersion: user.sessionVersion,
      },
      action: "auth.login.sso",
      entity: "User",
      entityId: user.id,
      summary: `SSO login: ${user.username}`,
      ip,
    });

    if (requireOtp && !hasTotp) {
      return Response.redirect(`${appBaseUrl()}/admin/account?setup2fa=1`);
    }

    return Response.redirect(`${appBaseUrl()}/`);
  } catch (e) {
    console.error("[sso] callback failed", e);
    return Response.redirect(`${appBaseUrl()}/admin/login?error=sso_failed`);
  }
}
