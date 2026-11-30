/**
 * Passwords that were published on the old login page. They are refused at sign-in,
 * whatever account they belong to. Run `npm run accounts:secure` to set a new one.
 */
const RETIRED = new Set(['Password123!']);

export function isRetiredPassword(password: string): boolean {
  return RETIRED.has(password);
}
