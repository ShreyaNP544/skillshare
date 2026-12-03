import "server-only";
import bcrypt from "bcryptjs";
import { BCRYPT_ROUNDS } from "@/constants/auth";

export const hashPassword = (password: string) =>
  bcrypt.hash(password, BCRYPT_ROUNDS);
export const verifyPassword = (password: string, hash: string) =>
  bcrypt.compare(password, hash);

/** Compared against when the email doesn't exist, so response time doesn't reveal it. */
let dummyHash: Promise<string> | undefined;
export const getDummyHash = () => {
  dummyHash ??= bcrypt.hash("not-a-real-password", BCRYPT_ROUNDS);
  return dummyHash;
};
