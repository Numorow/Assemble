/**
 * iOS Safari never fires beforeinstallprompt, so it needs a manual
 * "Add to Home Screen" instructional fallback. Detection is necessarily
 * UA-sniffing-based since there's no feature-detection API for this —
 * best-effort, not a security boundary (it only gates which onboarding
 * copy to show).
 */
export function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS 13+ reports as "Macintosh" but has touch support
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}
