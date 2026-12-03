import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { OTP_LENGTH } from "@/constants/auth";
import { env } from "@/lib/env";

export const randomToken = (bytes = 32) =>
  randomBytes(bytes).toString("base64url");

export const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

/** HMAC with the server secret: a 6-digit code is too small to store as a plain hash. */
export const hmac = (value: string) =>
  createHmac("sha256", env().JWT_SECRET).update(value).digest("hex");

export const generateOtp = () =>
  String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");

export const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
