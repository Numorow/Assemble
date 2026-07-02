"use client";

import { useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";

const FLASH_MESSAGES: Record<string, () => void> = {
  signed_in: () => toast.success("Signed in — welcome back"),
  invited: () => toast.success("You're in — let's finish setting up your account"),
};

const ERROR_MESSAGES: Record<string, string> = {
  otp_expired:
    "That sign-in link expired or was already used — request a new one below.",
  invite_failed:
    "That invite link expired or was already used — ask your admin to resend it.",
  auth_failed: "We couldn't sign you in with that link — please try again.",
};

/**
 * Mounted once, app-wide. Reads the one-shot `flash`/`error` params that
 * app/auth/callback and app/auth/confirm attach on redirect, shows the
 * matching toast, then strips the params so a refresh doesn't re-fire it.
 */
export function AuthFlash() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const flash = searchParams.get("flash");
  const error = searchParams.get("error");

  useEffect(() => {
    if (!flash && !error) return;

    if (flash) (FLASH_MESSAGES[flash] ?? FLASH_MESSAGES.signed_in)();
    if (error) toast.error(ERROR_MESSAGES[error] ?? ERROR_MESSAGES.auth_failed);

    const next = new URLSearchParams(searchParams);
    next.delete("flash");
    next.delete("error");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // Only re-run when the flash/error values themselves change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash, error]);

  return null;
}
