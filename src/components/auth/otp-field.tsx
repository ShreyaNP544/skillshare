"use client";

import { PinInput } from "@/components/base/input/pin-input";
import { OTP_LENGTH } from "@/constants/auth";

export function OtpField({
  value,
  onChange,
  invalid,
  onComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  onComplete?: (v: string) => void;
}) {
  return (
    <PinInput size="xs" invalid={invalid} className="items-center">
      <PinInput.Label className="sr-only">Verification code</PinInput.Label>
      <PinInput.Group
        maxLength={OTP_LENGTH}
        value={value}
        onChange={(v) => onChange(v.replace(/\D/g, ""))}
        onComplete={onComplete}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="^\d*$"
      >
        {Array.from({ length: OTP_LENGTH }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length slot list
          <PinInput.Slot key={i} index={i} />
        ))}
      </PinInput.Group>
    </PinInput>
  );
}
