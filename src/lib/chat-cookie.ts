import { cookies } from "next/headers";

export const CHAT_COOKIE = "snk_chat_token";

export async function getChatTokenFromCookies() {
  const store = await cookies();
  return store.get(CHAT_COOKIE)?.value || null;
}

export async function setChatTokenCookie(token: string) {
  const store = await cookies();
  store.set(CHAT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" ||
      process.env.FORCE_HTTPS === "true" ||
      process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearChatTokenCookie() {
  const store = await cookies();
  store.delete(CHAT_COOKIE);
}
