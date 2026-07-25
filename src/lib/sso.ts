import { createHash, randomBytes } from "crypto";

export function isSsoEnabled() {
  return (
    process.env.OIDC_ENABLED === "true" &&
    !!process.env.OIDC_ISSUER &&
    !!process.env.OIDC_CLIENT_ID &&
    !!process.env.OIDC_CLIENT_SECRET
  );
}

export function ssoProviderLabel() {
  return process.env.OIDC_PROVIDER_LABEL || "Microsoft / SSO";
}

function appBaseUrl() {
  return (process.env.APP_BASE_URL || "http://localhost:3007").replace(/\/$/, "");
}

export function ssoRedirectUri() {
  return process.env.OIDC_REDIRECT_URI || `${appBaseUrl()}/api/auth/sso/callback`;
}

type OidcDiscovery = {
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint?: string;
  end_session_endpoint?: string;
};

let cachedDiscovery: { at: number; data: OidcDiscovery } | null = null;

export async function getOidcDiscovery(): Promise<OidcDiscovery> {
  if (cachedDiscovery && Date.now() - cachedDiscovery.at < 60 * 60 * 1000) {
    return cachedDiscovery.data;
  }
  const issuer = (process.env.OIDC_ISSUER || "").replace(/\/$/, "");
  const url = `${issuer}/.well-known/openid-configuration`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) {
    throw new Error(`OIDC discovery failed: ${res.status}`);
  }
  const data = (await res.json()) as OidcDiscovery;
  cachedDiscovery = { at: Date.now(), data };
  return data;
}

export function createPkce() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(16).toString("hex");
  return { verifier, challenge, state };
}

export async function buildAuthorizeUrl(params: {
  state: string;
  challenge: string;
}) {
  const discovery = await getOidcDiscovery();
  const url = new URL(discovery.authorization_endpoint);
  url.searchParams.set("client_id", process.env.OIDC_CLIENT_ID || "");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", ssoRedirectUri());
  url.searchParams.set("scope", process.env.OIDC_SCOPES || "openid profile email");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export async function exchangeCode(params: {
  code: string;
  verifier: string;
}) {
  const discovery = await getOidcDiscovery();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: ssoRedirectUri(),
    client_id: process.env.OIDC_CLIENT_ID || "",
    client_secret: process.env.OIDC_CLIENT_SECRET || "",
    code_verifier: params.verifier,
  });

  const res = await fetch(discovery.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Token exchange failed: ${res.status} ${text}`);
  }
  return (await res.json()) as {
    access_token: string;
    id_token?: string;
    token_type?: string;
  };
}

export async function fetchUserInfo(accessToken: string) {
  const discovery = await getOidcDiscovery();
  if (!discovery.userinfo_endpoint) {
    throw new Error("OIDC userinfo endpoint missing");
  }
  const res = await fetch(discovery.userinfo_endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`UserInfo failed: ${res.status}`);
  }
  return (await res.json()) as {
    sub: string;
    email?: string;
    preferred_username?: string;
    name?: string;
  };
}
