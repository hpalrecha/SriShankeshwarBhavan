/**
 * Night pause for the background payment check, so the database can sleep.
 *
 * Off unless PAYMENT_CHECK_NIGHT_PAUSE=true. Between 22:00 and 08:00 IST the
 * 2-minute check runs only for a while after a payment order was created.
 * Daytime behaviour does not change. Pending rows have no age limit, so the
 * first check after 08:00 still picks up anything left from the night.
 */
const ACTIVE_WINDOW_MS = 2 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// A restart counts as activity, so checks continue for a while after a deploy.
let lastPaymentActivity = Date.now();

export function markPaymentActivity(now: number = Date.now()): void {
  lastPaymentActivity = now;
}

export function nightPauseEnabled(): boolean {
  return process.env.PAYMENT_CHECK_NIGHT_PAUSE === "true";
}

export function paymentCheckDue(now: number = Date.now()): boolean {
  if (!nightPauseEnabled()) return true;
  const hourIST = new Date(now + IST_OFFSET_MS).getUTCHours();
  const night = hourIST >= 22 || hourIST < 8;
  return !night || now - lastPaymentActivity < ACTIVE_WINDOW_MS;
}
