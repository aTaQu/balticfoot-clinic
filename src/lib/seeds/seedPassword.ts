/**
 * Password for a login the seed creates on an empty database.
 *
 * Production has no default: this repo is public, so a fallback here would be a
 * known admin password on a live site. Locally and in tests the default is fine.
 *
 * Call it only once the users table is known to be empty. A clinic that already
 * has its logins boots without these variables.
 */
export function seedPassword(
  name: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const value = env[name]
  if (value) return value
  if (env.NODE_ENV === 'production') {
    throw new Error(
      `${name} is not set. A production database without users needs it to create the first admin login.`,
    )
  }
  return 'local-dev-only'
}
