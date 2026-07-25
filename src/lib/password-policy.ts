export function validatePasswordStrength(password: string) {
  if (password.length < 8) {
    return "Password must be at least 8 characters";
  }
  if (password.length > 200) {
    return "Password is too long";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include a lowercase letter";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must include an uppercase letter";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must include a number";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must include a special character";
  }
  return null;
}

export function isValidUsername(username: string) {
  return /^[a-zA-Z0-9._-]{3,50}$/.test(username);
}
