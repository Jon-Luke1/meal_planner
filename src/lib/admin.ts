/**
 * Owner-only pages (like /analytics) are open to the emails in the ADMIN_EMAILS environment
 * variable (comma-separated). With it unset, nobody can open them.
 */
export function isAdminEmail(email: unknown): boolean {
  if (typeof email !== "string" || !email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}
