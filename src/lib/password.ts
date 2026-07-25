import bcrypt from "bcryptjs";

const ROUNDS = 12;

/** Dummy hash used to keep verify timing similar when a user is missing. */
const DUMMY_HASH =
  "$2b$12$AylpKMvt2qj6EYuXBq0KXOQRrspCMu33H9X5WSTcuLGhcRXc4gBCS";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export async function verifyPasswordSafe(
  password: string,
  passwordHash: string | null | undefined,
) {
  return verifyPassword(password, passwordHash || DUMMY_HASH);
}
