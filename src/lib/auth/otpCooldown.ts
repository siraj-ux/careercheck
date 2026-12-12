/**
 * Progressive OTP resend cooldown schedule (in seconds):
 * - After 1st OTP: 30 seconds
 * - After 2nd OTP: 1 minute (60 seconds)
 * - After 3rd OTP: 5 minutes (300 seconds)
 * - After 4th+ OTP: 10 minutes (600 seconds)
 */
export const OTP_COOLDOWN_SCHEDULE_SECONDS = [30, 60, 300, 600] as const;

export const OTP_COOLDOWN_WINDOW_MS = 30 * 60 * 1000; // 30-minute rolling window

/**
 * Returns required cooldown wait in seconds after `sentCount` OTPs in the active streak.
 */
export function getOtpCooldownSeconds(sentCount: number): number {
  if (sentCount <= 0) return 0;
  const idx = Math.min(sentCount - 1, OTP_COOLDOWN_SCHEDULE_SECONDS.length - 1);
  return OTP_COOLDOWN_SCHEDULE_SECONDS[idx];
}

/**
 * Formats seconds as MM:SS for live countdown displays (e.g. `0:30`, `1:00`, `5:00`, `10:00`).
 */
export function formatOtpCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? `0${secs}` : secs}`;
}

/**
 * Formats seconds into readable prose for API / banner messages.
 */
export function formatOtpWaitLabel(totalSeconds: number): string {
  const safe = Math.max(1, Math.ceil(totalSeconds));
  if (safe < 60) {
    return `${safe} second${safe === 1 ? '' : 's'}`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (secs === 0) {
    return `${mins} minute${mins === 1 ? '' : 's'}`;
  }
  return `${mins}m ${secs}s`;
}
