// End-to-end auth and authorisation flows against a running MediCore + Supabase.
// 1. Create the test accounts:  run tests/e2e/fixtures.sql (setup section) in the Supabase SQL editor.
// 2. Start the app (npm run build && npm start), then: node tests/e2e/auth-flows.cjs
// 3. Remove the test accounts: run the cleanup section of fixtures.sql.

const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const shots = process.env.E2E_SHOTS_DIR ?? "test-results";
const results = [];
const check = (name, cond) => {
  results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);
};

(async () => {
  const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } });
  const errors = [];

  // ---------- patient
  let ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror " + e.message));
  await page.goto(BASE + "/patient/dashboard");
  check("signed-out visitor is sent to login with next", page.url().includes("/login?next=%2Fpatient%2Fdashboard"));

  await page.fill("#email", "e2e.patient@medicore.test");
  await page.fill("#password", "wrong-password-123");
  await page.click("button[type=submit]");
  await page.waitForSelector("text=Email or password is incorrect.");
  check("wrong password shows a generic error", true);
  await page.waitForSelector("button[type=submit]:not([disabled])");

  await page.fill("#password", "E2E-test-password-1");
  await Promise.all([page.waitForURL("**/patient/dashboard"), page.click("button[type=submit]")]);
  await page.waitForSelector('h1:has-text("Welcome, Esha")');
  check("patient signs in and lands on own dashboard with real name", true);
  await page.screenshot({ path: `${shots}/e2e-patient-dashboard.png` });

  await page.goto(BASE + "/admin/dashboard");
  await page.waitForURL("**/patient/dashboard");
  check("patient cannot open admin portal", page.url().endsWith("/patient/dashboard"));
  await page.goto(BASE + "/doctor/dashboard");
  await page.waitForURL("**/patient/dashboard");
  check("patient cannot open doctor portal", page.url().endsWith("/patient/dashboard"));

  await page.click('aside button[aria-label="Sign out"]');
  await page.waitForURL("**/login?notice=signed_out");
  check("sign out returns to login", true);
  await page.goto(BASE + "/patient/dashboard");
  check("after sign out the portal is closed", page.url().includes("/login"));
  await ctx.close();

  // ---------- doctor applicant
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror " + e.message));
  await page.goto(BASE + "/login");
  await page.fill("#email", "e2e.doctor@medicore.test");
  await page.fill("#password", "E2E-test-password-2");
  await Promise.all([page.waitForURL("**/application"), page.click("button[type=submit]")]);
  await page.waitForSelector("text=Pending verification");
  check("pending applicant lands on application page", true);
  await page.goto(BASE + "/doctor/dashboard");
  await page.waitForURL("**/application");
  check("pending applicant cannot use doctor portal", page.url().endsWith("/application"));
  await page.goto(BASE + "/patient/dashboard");
  await page.waitForURL("**/application");
  check("applicant is not a patient", page.url().endsWith("/application"));

  await page.setInputFiles("#credential-files", require("path").join(__dirname, "fixtures", "licence-test.pdf"));
  await page.click('button:has-text("Upload documents")');
  await page.waitForSelector("text=Documents attached", { timeout: 20000 });
  await page.waitForSelector("text=licence-test.pdf", { timeout: 10000 });
  check("applicant uploads credential to private storage", true);
  await page.screenshot({ path: `${shots}/e2e-application.png`, fullPage: true });
  await ctx.close();

  // ---------- contact form (anonymous)
  ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  page = await ctx.newPage();
  await page.goto(BASE + "/contact");
  await page.fill("#c-name", "E2E Visitor");
  await page.fill("#c-email", "e2e.visitor@medicore.test");
  await page.fill("#c-message", "This is an automated end-to-end test message.");
  await page.click("button[type=submit]");
  await page.waitForSelector("text=Message sent", { timeout: 15000 });
  check("anonymous contact message is stored", true);

  // ---------- real sign-up attempt (shows how the email provider behaves)
  await page.goto(BASE + "/register");
  await page.fill("#fullName", "Signup Test");
  await page.fill("#email", "e2e.signup@medicore.test");
  await page.fill("#phone", "0300 7654321");
  await page.fill("#dateOfBirth", "1992-02-02");
  await page.fill("#password", "E2E-signup-password");
  await page.fill("#confirmPassword", "E2E-signup-password");
  await page.check("input[name=acceptTerms]");
  await page.click("button[type=submit]");
  await page.waitForTimeout(6000);
  const signupUrl = page.url();
  const alert = (await page.locator("form [role=alert]").allTextContents()).join(" | ");
  results.push(`INFO  sign-up result: url=${signupUrl.replace(BASE, "")} alert=${alert}`);
  await page.screenshot({ path: `${shots}/e2e-signup.png` });

  await browser.close();
  console.log(results.join("\n"));
  console.log("page errors:", errors.length ? errors : "none");
})().catch((e) => {
  console.log(results.join("\n"));
  console.error("E2E FAILED:", e.message);
  process.exit(1);
});
