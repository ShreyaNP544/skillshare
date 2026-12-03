export const ACCESS_COOKIE = "cb_at";
export const REFRESH_COOKIE = "cb_rt";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export const OTP_LENGTH = 6;
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

export const PASSWORD_MIN_LENGTH = 8;
export const BCRYPT_ROUNDS = 12;

/** Fixed-window rate limits: `max` hits per `windowSeconds`. */
export const RATE_LIMITS = {
  login: { max: 5, windowSeconds: 15 * 60 },
  otpResend: { max: 5, windowSeconds: 60 * 60 },
  otpResendCooldown: { max: 1, windowSeconds: OTP_RESEND_COOLDOWN_SECONDS },
  signup: { max: 10, windowSeconds: 60 * 60 },
  forgotPassword: { max: 5, windowSeconds: 60 * 60 },
} as const;

export const LOGIN_LOCK_MINUTES = 15;
