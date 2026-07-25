import { cookies } from "next/headers";
import { buildAuthorizeUrl, createPkce, isSsoEnabled } from "@/lib/sso";

export async function GET() {
  if (!isSsoEnabled()) {
    return Response.json({ error: "SSO is not enabled" }, { status: 404 });
  }

  const { verifier, challenge, state } = createPkce();
  const cookieStore = await cookies();
  const secure =
    process.env.NODE_ENV === "production" ||
    process.env.FORCE_HTTPS === "true" ||
    process.env.COOKIE_SECURE === "true";

  cookieStore.set(
    "snk_sso_pkce",
    JSON.stringify({ verifier, state }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 600,
    },
  );

  const url = await buildAuthorizeUrl({ state, challenge });
  return Response.redirect(url);
}
