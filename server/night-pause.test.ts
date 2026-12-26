import assert from "node:assert/strict";
import { markPaymentActivity, paymentCheckDue } from "./night-pause";

const ist = (s: string) => Date.parse(`${s}+05:30`);
const HOUR = 60 * 60 * 1000;

delete process.env.PAYMENT_CHECK_NIGHT_PAUSE;
markPaymentActivity(0);
assert.equal(paymentCheckDue(ist("2026-12-26T02:00:00")), true, "flag off: always check");

process.env.PAYMENT_CHECK_NIGHT_PAUSE = "true";
assert.equal(paymentCheckDue(ist("2026-12-26T08:00:00")), true, "08:00 is day");
assert.equal(paymentCheckDue(ist("2026-12-26T21:59:00")), true, "21:59 is day");
assert.equal(paymentCheckDue(ist("2026-12-26T22:00:00")), false, "22:00 quiet");
assert.equal(paymentCheckDue(ist("2026-12-27T07:59:00")), false, "07:59 quiet");

const paid = ist("2026-12-26T23:30:00");
markPaymentActivity(paid);
assert.equal(paymentCheckDue(paid + 2 * 60 * 1000), true, "night payment is checked");
assert.equal(paymentCheckDue(paid + 2 * HOUR - 1), true);
assert.equal(paymentCheckDue(paid + 2 * HOUR), false, "quiet again after 2 hours");

console.log("night-pause tests passed");
