import QRCode from "qrcode";
import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { generateTotpSecret, totpOtpauthUrl, verifyTotpCode } from "@/lib/totp";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString } from "@/lib/validators";

export async function GET() {
  const auth = await requireAdmin({
    permission: "account.self",
    allowPasswordChangePending: true,
    allowTotpSetupPending: true,
  });
  if (!auth.ok) return auth.response;

  const user = await prisma.user.findUnique({
    where: { id: auth.session.userId },
    select: { totpEnabled: true },
  });

  return Response.json({ enabled: !!user?.totpEnabled });
}

/** Start TOTP setup — returns secret + otpauth URL + QR (not yet enabled). */
export async function POST(request: Request) {
  const auth = await requireAdmin({
    permission: "account.self",
    allowPasswordChangePending: true,
    allowTotpSetupPending: true,
  });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const action = body?.action || "setup";

  if (action === "setup") {
    const secret = generateTotpSecret();
    await prisma.user.update({
      where: { id: auth.session.userId },
      data: { totpSecret: secret, totpEnabled: false },
    });
    const otpauthUrl = totpOtpauthUrl({
      secret,
      username: auth.session.username,
      issuer: "SNK Intranet",
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 240,
      color: { dark: "#152033", light: "#ffffff" },
    });
    return Response.json({
      secret,
      otpauthUrl,
      qrDataUrl,
    });
  }

  if (action === "enable") {
    const code = body?.code;
    if (!isNonEmptyString(code, 12)) {
      return Response.json({ error: "Code required" }, { status: 400 });
    }
    const user = await prisma.user.findUnique({
      where: { id: auth.session.userId },
    });
    if (!user?.totpSecret) {
      return Response.json({ error: "Run setup first" }, { status: 400 });
    }
    if (!verifyTotpCode(user.totpSecret, code)) {
      return Response.json({ error: "Invalid code" }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: true },
    });
    void writeAuditLog({
      actor: auth.session,
      action: "auth.totp.enable",
      entity: "User",
      entityId: user.id,
      summary: `Enabled 2FA for ${user.username}`,
      ip: getClientIp(request),
    });
    return Response.json({ ok: true, enabled: true });
  }

  if (action === "disable") {
    const code = body?.code;
    const user = await prisma.user.findUnique({
      where: { id: auth.session.userId },
    });
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.totpEnabled && user.totpSecret) {
      if (!isNonEmptyString(code, 12) || !verifyTotpCode(user.totpSecret, code)) {
        return Response.json({ error: "Valid code required to disable 2FA" }, { status: 400 });
      }
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { totpSecret: null, totpEnabled: false },
    });
    void writeAuditLog({
      actor: auth.session,
      action: "auth.totp.disable",
      entity: "User",
      entityId: user.id,
      summary: `Disabled 2FA for ${user.username}`,
      ip: getClientIp(request),
    });
    return Response.json({ ok: true, enabled: false });
  }

  return Response.json({ error: "Unknown action" }, { status: 400 });
}
