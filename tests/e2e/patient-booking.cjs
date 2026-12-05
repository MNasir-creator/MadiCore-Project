// End-to-end patient journey: sign in → book a demo doctor → see booking, notification and invoice
// → edit profile → reschedule → cancel. Needs the e2e patient from tests/e2e/fixtures.sql.
//   E2E_BASE_URL=http://localhost:3000 node tests/e2e/patient-booking.cjs
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS_DIR ?? "test-results";
const DOCTOR = "/doctors/kamran-malik-005";
const results = [];
const check = (name, cond) => results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);

(async () => {
  const proxy = process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
    : undefined;
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Signed out: the doctor page invites sign-in instead of booking
  await page.goto(BASE + DOCTOR);
  await page.waitForSelector("text=Sign in to book");
  check("signed-out visitor is asked to sign in before booking", true);
  await page.click("text=Sign in to book");
  await page.waitForURL("**/login?next=**");
  await page.fill("#email", "e2e.patient@medicore.test");
  await page.fill("#password", "E2E-test-password-1");
  await Promise.all([page.waitForURL("**" + DOCTOR), page.click("button[type=submit]")]);
  check("sign-in returns to the doctor page", true);

  // Book the second available day's first time (stays outside the 24h change window)
  await page.waitForSelector("text=Confirm booking");
  const days = page.locator('[aria-labelledby="day-label"] button');
  const dayCount = await days.count();
  await days.nth(Math.min(2, dayCount - 1)).click();
  await page.locator('[role="radiogroup"] button').first().click();
  await page.fill("#visit-reason", "Routine check");
  await page.screenshot({ path: `${SHOTS}/e2e-booking-picker.png`, fullPage: false });
  await Promise.all([
    page.waitForURL("**/patient/appointments?booked=**", { timeout: 30000 }),
    page.click("text=Confirm booking"),
  ]);
  await page.waitForSelector("text=Your appointment is booked");
  check("booking succeeds and lands on My appointments", true);
  check("booking is labelled demo", (await page.locator("text=Demo booking").count()) > 0);
  check("status shows confirmed", (await page.locator("text=Confirmed").count()) > 0);
  await page.screenshot({ path: `${SHOTS}/e2e-appointments.png`, fullPage: true });

  await page.goto(BASE + "/patient/notifications");
  check("confirmation notification arrives", (await page.locator("text=Appointment confirmed").count()) > 0);
  await page.click("text=Mark all as read");
  await page.waitForSelector("text=You're all caught up.");
  check("mark all as read", true);

  await page.goto(BASE + "/patient/invoices");
  check("invoice issued for the booking", (await page.locator("text=Consultation with Dr. Kamran Malik").count()) > 0);
  check("invoice shows unpaid balance", (await page.locator("text=Unpaid").count()) > 0);

  await page.goto(BASE + "/patient/dashboard");
  check("dashboard lists the upcoming appointment", (await page.locator("text=Dr. Kamran Malik").count()) > 0);
  await page.screenshot({ path: `${SHOTS}/e2e-patient-dashboard.png`, fullPage: true });

  // Profile
  await page.goto(BASE + "/patient/profile");
  await page.fill("#allergies", "Penicillin");
  await page.fill("#emergencyContactPhone", "12345");
  await page.click("text=Save profile");
  await page.waitForSelector("#emergencyContactPhone-error");
  check("invalid phone rejected with a field message", true);
  await page.fill("#emergencyContactName", "Ali Test");
  await page.fill("#emergencyContactPhone", "0321 7654321");
  await page.click("text=Save profile");
  await page.waitForSelector("text=Profile saved.");
  await page.reload();
  check("profile changes persist", (await page.inputValue("#allergies")) === "Penicillin");

  // Reschedule
  await page.goto(BASE + "/patient/appointments");
  await page.click('a:has-text("Reschedule")');
  await page.waitForURL("**/reschedule");
  const rdays = page.locator('[aria-labelledby="day-label"] button');
  await rdays.nth(Math.min(3, (await rdays.count()) - 1)).click();
  await page.locator('[role="radiogroup"] button').first().click();
  await Promise.all([
    page.waitForURL("**/patient/appointments?rescheduled=**", { timeout: 30000 }),
    page.click("text=Move appointment"),
  ]);
  check("reschedule moves the appointment", (await page.locator("text=Your appointment has been moved.").count()) > 0);

  // Cancel
  await page.click('button:has-text("Cancel appointment")');
  await page.click('button:has-text("Confirm cancellation")');
  await page.waitForSelector("text=Tell us briefly why you're cancelling");
  check("cancel requires a reason", true);
  await page.fill('textarea[id^="cancel-"]', "Feeling better");
  await page.click('button:has-text("Confirm cancellation")');
  await page.waitForSelector("text=No upcoming appointments", { timeout: 20000 });
  check("cancellation moves the visit to past", (await page.locator("text=Cancelled: Feeling better").count()) > 0);
  await page.goto(BASE + "/patient/invoices");
  check("invoice voided after cancellation", (await page.locator("text=Cancelled").count()) > 0);

  // Role isolation still holds
  await page.goto(BASE + "/admin/dashboard");
  await page.waitForURL("**/patient/dashboard");
  check("patient still cannot open admin portal", true);

  await browser.close();
  console.log(results.join("\n"));
  console.log("page errors:", errors.length ? errors : "none");
  if (results.some((r) => r.startsWith("FAIL"))) process.exit(1);
})().catch((e) => {
  console.log(results.join("\n"));
  console.error("E2E FAILED:", e.message);
  process.exit(1);
});
