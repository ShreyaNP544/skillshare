import { APP_NAME } from "@/constants/app";
import { cx } from "@/utils/cx";

/** Two arches, one inside the other: a bridge between people. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cx("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#7F56D9" />
      <path d="M8 22V17.5C8 13.36 11.58 10 16 10s8 3.36 8 7.5V22" stroke="white" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M12.5 22v-3.5a3.5 3.5 0 0 1 7 0V22" stroke="white" strokeOpacity=".55" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, showText = true, textClassName }: { className?: string; showText?: boolean; textClassName?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {showText && <span className={cx("text-md font-semibold tracking-tight whitespace-nowrap text-primary", textClassName)}>{APP_NAME}</span>}
    </span>
  );
}
