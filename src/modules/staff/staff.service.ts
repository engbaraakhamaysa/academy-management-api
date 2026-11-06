import { hashPassword } from "../auth/password-hash.js";
import { createAccountant } from "./staff.repository.js";
export async function provisionAccountant(
  academyId: string,
  email: string,
  password: string,
) {
  return createAccountant(academyId, email, await hashPassword(password));
}
