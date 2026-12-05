// End-to-end administration: team roles, reception desk (patients, appointments, billing),
// pharmacy stock, admin reversals, analytics and CSV reports. Needs tests/e2e/fixtures.sql accounts.
//   E2E_BASE_URL=http://localhost:3000 node tests/e2e/admin-operations.cjs
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS_DIR ?? "test-results";
const results = [];
const check = (name, cond) => results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);
const ACCOUNTS = {
  admin: ["e2e.admin@medicore.test", "E2E-test-password-3", "/admin/dashboard"],
  patient: ["e2e.patient@medicore.test", "E2E-test-password-1", "/patient/dashboard"],
  reception: ["e2e.reception@medicore.test", "E2E-test-password-4", "/admin/dashboard"],
  pharmacy: ["e2e.pharmacy@medicore.test", "E2E-test-password-5", "/admin/dashboard"],
};

(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const errors = [];
  async function signIn(who) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    page.on("dialog", (d) => d.accept());
    await page.goto(BASE + "/login");
    await page.waitForSelector("button[type=submit]:not([disabled])");
    await page.fill("#email", ACCOUNTS[who][0]);
    await page.fill("#password", ACCOUNTS[who][1]);
    await Promise.all([page.waitForURL(`**${ACCOUNTS[who][2]}**`, { timeout: 30000 }), page.click("button[type=submit]")]);
    return page;
  }
  const navLabels = async (page) => {
    await page.waitForSelector('aside nav a:has-text("Overview")');
    await page.waitForTimeout(800); // the role-filtered menu replaces the loading menu
    return page.locator("aside nav a").evaluateAll((as) => as.map((a) => a.textContent.trim()));
  };

  // --- Admin gives staff roles ---
  const admin = await signIn("admin");
  await admin.waitForSelector("text=Clinic overview");
  check("admin dashboard shows real figures", (await admin.locator("text=Patients").count()) > 0 && (await admin.locator("text=Demo doctors").count()) > 0);
  check("admin sees the full menu", (await navLabels(admin)).length === 9);
  await admin.goto(BASE + "/admin/settings");
  for (const [email, role] of [["e2e.reception@medicore.test", "receptionist"], ["e2e.pharmacy@medicore.test", "pharmacist"]]) {
    await admin.fill("#staff-email", email);
    await admin.selectOption("#staff-role", role);
    await admin.click('button:has-text("Give role")');
    await admin.waitForSelector("text=Role given.");
    await admin.reload();
  }
  await admin.waitForSelector("text=Faisal Pharmacy");
  check("admin gives reception and pharmacy roles", (await admin.locator("text=Rida Reception").count()) >= 1);
  await admin.fill("#staff-email", "nobody@medicore.test");
  await admin.click('button:has-text("Give role")');
  await admin.waitForSelector("text=No confirmed account with that email");
  check("unknown email is refused", true);

  // --- Patient books (creates an invoice) ---
  const patient = await signIn("patient");
  await patient.goto(BASE + "/doctors/kamran-malik-005");
  await patient.waitForSelector("text=Confirm booking");
  const days = patient.locator('[aria-labelledby="day-label"] button');
  await days.nth(Math.min(2, (await days.count()) - 1)).click();
  await patient.locator('[role="radiogroup"] button').first().click();
  await Promise.all([patient.waitForURL("**/patient/appointments?booked=**", { timeout: 30000 }), patient.click("text=Confirm booking")]);
  check("patient booking creates an appointment", true);
  await patient.goto(BASE + "/admin/dashboard");
  await patient.waitForURL("**/patient/dashboard**", { timeout: 15000 });
  check("patient can't open the admin portal", true);

  // --- Reception desk ---
  const recep = await signIn("reception");
  const recepNav = await navLabels(recep);
  check("reception menu: overview, patients, appointments, billing", JSON.stringify(recepNav) === JSON.stringify(["Overview", "Patients", "Appointments", "Billing"]));
  await recep.goto(BASE + "/admin/inventory");
  await recep.waitForURL("**/admin/dashboard");
  check("reception can't open inventory", true);
  await recep.goto(BASE + "/admin/patients?q=Esha");
  await recep.waitForSelector("text=e2e.patient@medicore.test");
  check("reception finds the patient with contact details", (await recep.locator("text=+923001112233").count()) > 0 || (await recep.locator("text=No phone").count()) > 0);
  check("reception can't suspend accounts", (await recep.locator('button:has-text("Suspend")').count()) === 0);
  await recep.goto(BASE + "/admin/appointments?range=later&demo=1");
  await recep.waitForSelector("text=Esha Test", { timeout: 15000 });
  check("upcoming bookings listed with patient and doctor", (await recep.locator("text=Esha Test").count()) > 0 && (await recep.locator("text=Dr. Kamran Malik").count()) > 0);
  await recep.goto(BASE + "/admin/billing?status=open&demo=1&q=esha");
  await recep.waitForSelector("text=Record payment");
  const amount = recep.locator('input[name="amount"]').first();
  const balance = Number(await amount.inputValue());
  await amount.fill(String(balance + 1));
  await recep.locator('button:has-text("Record payment")').first().click();
  await recep.waitForSelector("text=That is more than the balance");
  check("overpayment refused", true);
  await amount.fill("1000");
  await recep.locator('input[name="reference"]').first().fill("RCPT-E2E-1");
  await recep.locator('button:has-text("Record payment")').first().click();
  await recep.waitForSelector("text=Part paid");
  check("reception records a part payment", true);
  check("reception can't void or reverse", (await recep.locator('button:has-text("Void invoice")').count()) === 0 && (await recep.locator('button:has-text("Reverse")').count()) === 0);
  await recep.screenshot({ path: `${SHOTS}/e2e-admin-billing.png`, fullPage: true });

  // --- Admin reverses and voids; reports and analytics ---
  await admin.goto(BASE + "/admin/billing?status=open&demo=1&q=esha");
  await admin.locator("summary", { hasText: "Items and payments" }).first().click();
  await admin.locator('button:has-text("Reverse")').first().click();
  await admin.fill('textarea[id^="reason-"]', "Recorded on the wrong invoice");
  await admin.click('button:has-text("Reverse payment")');
  await admin.waitForSelector("text=Payment reversed.");
  await admin.reload();
  check("admin reverses the payment (invoice unpaid again)", (await admin.locator("text=Unpaid").count()) > 0);
  await admin.goto(BASE + "/admin/analytics?days=90");
  await admin.waitForSelector("text=Bookings by specialty");
  check("analytics loads with charts and table views", (await admin.locator("text=Show as a table").count()) >= 4);
  await admin.screenshot({ path: `${SHOTS}/e2e-admin-analytics.png`, fullPage: true });
  const [download] = await Promise.all([
    admin.waitForEvent("download"),
    admin.goto(BASE + "/admin/reports").then(() => admin.locator('form:has(input[value="payments"]) button').click()),
  ]);
  const csv = require("node:fs").readFileSync(await download.path(), "utf8");
  check("payments CSV export includes the payment and reversal", csv.includes("RCPT-E2E-1") && csv.includes("reversed"));
  const anonCsv = await (await browser.newContext()).request.get(`${BASE}/admin/reports/export?kind=payments`, { maxRedirects: 0 });
  check("signed-out users can't export", anonCsv.status() !== 200 || !(await anonCsv.text()).includes("RCPT-E2E-1"));
  const recepCsv = await recep.request.get(`${BASE}/admin/reports/export?kind=payments`);
  check("reception can't export reports", recepCsv.status() === 404);
  await admin.goto(BASE + "/admin/settings");
  check("audit log shows the billing actions", (await admin.locator("text=Recorded a payment").count()) > 0 && (await admin.locator("text=Reversed a payment").count()) > 0);

  // --- Pharmacy ---
  const pharm = await signIn("pharmacy");
  check("pharmacy menu: overview and inventory", JSON.stringify(await navLabels(pharm)) === JSON.stringify(["Overview", "Inventory"]));
  await pharm.goto(BASE + "/admin/billing");
  await pharm.waitForURL("**/admin/dashboard");
  check("pharmacy can't open billing", true);
  await pharm.goto(BASE + "/admin/inventory");
  await pharm.fill("#m-name", "E2E Paracetamol 500 mg tablets");
  await pharm.fill("#m-gen", "Paracetamol");
  await pharm.fill("#m-re", "100");
  await pharm.click('button:has-text("Add medicine")');
  await pharm.waitForSelector("text=Medicine added.");
  await pharm.fill("#s-name", "E2E Supplies Rawalpindi");
  await pharm.click('button:has-text("Add supplier")');
  await pharm.waitForSelector("text=Supplier added.");
  await pharm.reload();
  const future = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  for (const [batch, days, qty] of [["E2E-LATE", 300, 40], ["E2E-SOON", 25, 20]]) {
    await pharm.selectOption("#r-med", { label: "E2E Paracetamol 500 mg tablets" });
    await pharm.selectOption("#r-sup", { label: "E2E Supplies Rawalpindi" });
    await pharm.fill("#r-batch", batch);
    await pharm.fill("#r-exp", future(days));
    await pharm.fill("#r-qty", String(qty));
    await pharm.fill("#r-ref", "E2E-PO");
    await pharm.fill("#r-cost", "2");
    await pharm.fill("#r-sell", "3");
    await pharm.click('button:has-text("Add to stock")');
    await pharm.waitForSelector(`text=Received ${qty} units.`);
  }
  await pharm.reload();
  const card = pharm.locator("li", { hasText: "E2E Paracetamol 500 mg tablets" }).first();
  await card.waitFor();
  check("stock adds up across batches (60) and shows low stock and expiry alerts",
    (await card.locator("text=60").count()) > 0 && (await card.locator("text=Low stock").count()) > 0 && (await card.locator("text=Expiring soon").count()) > 0);
  await pharm.selectOption("#d-med", { label: "E2E Paracetamol 500 mg tablets (60)" });
  await pharm.fill("#d-qty", "61");
  await pharm.fill("#d-ref", "E2E-RX-1");
  await pharm.click('button:has-text("Dispense")');
  await pharm.waitForSelector("text=Only 60 in date");
  check("can't dispense more than in stock", true);
  await pharm.fill("#d-qty", "25");
  await pharm.click('button:has-text("Dispense")');
  await pharm.waitForSelector("text=Dispensed 25 units");
  await pharm.reload();
  await pharm.locator("li", { hasText: "E2E Paracetamol 500 mg tablets" }).first().locator("summary").click();
  const batches = await pharm.locator("li", { hasText: "E2E Paracetamol 500 mg tablets" }).first().locator("li").allTextContents();
  check("dispensing used the soonest-expiring batch first", batches.length === 1 && batches[0].includes("E2E-LATE") && batches[0].includes("35 units"));
  await pharm.screenshot({ path: `${SHOTS}/e2e-admin-inventory.png`, fullPage: true });

  check("no browser errors", errors.length === 0);
  if (errors.length) console.log(errors.join("\n"));
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((r) => r.startsWith("FAIL")).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(results.join("\n"));
  console.error(e);
  process.exit(1);
});
