// Live walkthrough of every signed-in screen: guest booking, patient, doctor and admin portals.
// Needs the test accounts from tests/e2e/fixtures.sql (doctor approved, with hours, published).
//   E2E_BASE_URL=https://madicoreproject.vercel.app node tests/e2e/live-portals.cjs
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE_URL ?? "https://madicoreproject.vercel.app";
const results = [];
const check = (name, cond) => results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);
const ACCOUNTS = {
  patient: ["e2e.patient@medicore.test", "E2E-test-password-1", "/patient/dashboard"],
  doctor: ["e2e.doctor@medicore.test", "E2E-test-password-2", "/doctor/dashboard"],
  admin: ["e2e.admin@medicore.test", "E2E-test-password-3", "/admin/dashboard"],
};
const PAGES = {
  patient: ["dashboard", "appointments", "records", "prescriptions", "invoices", "messages", "notifications", "profile"],
  doctor: ["dashboard", "appointments", "patients", "consultations", "prescriptions", "availability", "messages", "profile"],
  admin: ["dashboard", "doctors", "patients", "appointments", "inventory", "billing", "analytics", "reports", "settings"],
};

(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const errors = [];
  const watch = (page, who) => {
    page.on("pageerror", (e) => errors.push(`${who} ${page.url()}: ${e.message}`));
    page.on("dialog", (d) => d.accept());
  };

  // Guest booking on a demo doctor (no account)
  const guest = await (await browser.newContext()).newPage();
  watch(guest, "guest");
  await guest.goto(BASE + "/doctors/kamran-malik-005");
  await guest.waitForSelector("text=Book without an account", { timeout: 20000 });
  const days = guest.locator('[aria-labelledby="day-label"] button');
  await days.nth(Math.min(1, (await days.count()) - 1)).click();
  await guest.locator('[role="radiogroup"] button').first().click();
  await guest.fill("#guest-name", "Live Guest Test");
  await guest.fill("#guest-phone", "0300 7654321");
  await guest.click('button:has-text("Book without an account")');
  await guest.waitForURL("**/patient/appointments?booked=**", { timeout: 30000 }).catch(() => {});
  const guestOk = guest.url().includes("/patient/appointments");
  check("guest books without an account", guestOk);
  if (guestOk) {
    const banner = await guest.waitForSelector("text=Create my login", { timeout: 15000 }).then(() => true).catch(() => false);
    check("guest sees the create-login banner", banner);
  }
  else console.log("guest message:", await guest.locator('[role="alert"]').allTextContents());

  for (const who of ["patient", "doctor", "admin"]) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
    watch(page, who);
    await page.goto(BASE + "/login");
    await page.waitForSelector("button[type=submit]:not([disabled])");
    await page.fill("#email", ACCOUNTS[who][0]);
    await page.fill("#password", ACCOUNTS[who][1]);
    await Promise.all([page.waitForURL(`**${ACCOUNTS[who][2]}**`, { timeout: 30000 }), page.click("button[type=submit]")]);
    check(`${who} signs in`, true);
    let ok = 0;
    for (const slug of PAGES[who]) {
      const res = await page.goto(`${BASE}/${who}/${slug}`, { waitUntil: "networkidle" });
      const heading = await page.locator("main h1").first().textContent({ timeout: 15000 }).catch(() => null);
      if (res.status() === 200 && heading && !(await page.locator("text=Something went wrong").count())) ok++;
      else console.log(`${who}/${slug}: status ${res.status()} heading ${heading}`);
    }
    check(`${who}: all ${PAGES[who].length} screens load`, ok === PAGES[who].length);

    if (who === "patient") {
      await page.goto(BASE + "/doctors");
      const r = await page.goto(BASE + "/find-doctor?q=cardiology");
      check("patient can browse doctors", r.status() === 200);
    }
    if (who === "doctor") {
      await page.goto(BASE + "/doctor/availability");
      check("doctor sees their weekly hours", (await page.locator("text=30-minute appointments").count()) === 7);
    }
    if (who === "admin") {
      await page.goto(BASE + "/admin/inventory");
      check("admin sees the medicine list", (await page.locator("text=Paracetamol 500 mg tablets").count()) > 0);
      await page.goto(BASE + "/admin/dashboard");
      check("admin dashboard shows stock figures", (await page.locator("text=Low stock").count()) > 0);
    }
  }

  check("no browser errors", errors.length === 0);
  if (errors.length) console.log(errors.slice(0, 10).join("\n"));
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((r) => r.startsWith("FAIL")).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(results.join("\n")); console.error(e); process.exit(1); });
