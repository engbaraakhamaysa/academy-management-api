import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
export function authKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32)
    throw new Error("AUTH_SECRET must contain at least 32 bytes");
  return new TextEncoder().encode(secret);
}
export const expiresIn = 3600;
export async function issueCredential(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer("academy-api")
    .setAudience("academy-api")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(authKey());
}
export async function verifyCredential(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, authKey(), {
    algorithms: ["HS256"],
    issuer: "academy-api",
    audience: "academy-api",
    requiredClaims: ["sub", "exp", "iat"],
  });
  return z.uuid().parse(payload.sub);
}
