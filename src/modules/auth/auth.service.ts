import { findUserByEmail } from "./auth.repository.js";
import { hashPassword, verifyPassword } from "./password-hash.js";
import { issueCredential, expiresIn } from "./auth-token.js";
// Perform the same expensive verification for unknown users.
const dummyHash = hashPassword("unused-" + crypto.randomUUID());
export async function login(email: string, password: string) {
  const user = await findUserByEmail(email);
  const valid = await verifyPassword(
    password,
    user?.passwordHash ?? (await dummyHash),
  );
  if (!user || !valid) return null;
  return {
    accessToken: await issueCredential(user.id),
    tokenType: "Bearer",
    expiresIn,
  };
}
