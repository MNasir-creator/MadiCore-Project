// Live smoke test of the deployed site: every public page loads with no browser errors,
// key flows render, and protected areas redirect when signed out.
//   E2E_BASE_URL=https://madicoreproject.vercel.app node tests/e2e/live-smoke.cjs
const { chromium, devices } = require("playwright");
const BASE = process.env.E2E_BASE_URL ?? "https://madicoreproject.vercel.app";
const results = [];
const check = (name, cond) => results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);

(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const errors = [];
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !page.url().includes("/no-such-page") && errors.push(`${page.url()}: console ${m.text()}`));

  for (const path of ["/", "/find-doctor", "/match", "/services", "/about", "/contact", "/privacy", "/terms", "/login", "/register", "/register/doctor", "/forgot-password"]) {
    const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
    check(`${path} loads (${res.status()})`, res.status() === 200);
  }
  const missing = await page.goto(BASE + "/no-such-page");
  check("unknown page returns 404", missing.status() === 404);

  await page.goto(BASE + "/");
  check("home shows live doctor counts", /\d+ doctors/.test(await page.locator("dl").first().innerText()));
  check("header has emergency 1122", (await page.locator('header a[href="tel:1122"]').count()) >= 1);
  await page.fill("#hero-q", "knee pain");
  await Promise.all([page.waitForURL("**/match?q=**"), page.click('button:has-text("Find my doctor")')]);
  await page.waitForSelector("text=Best match", { timeout: 20000 });
  check("hero search gives ranked matches", true);

  await page.goto(BASE + "/match?concern=heart");
  await page.waitForSelector("text=Best match", { timeout: 20000 });
  check("problem tile gives matches", (await page.locator('[aria-current="true"]', { hasText: "Heart" }).count()) === 1);

  await page.goto(BASE + "/find-doctor?trained=United%20Kingdom");
  check("trained-in filter (UK)", (await page.locator("text=/15 doctors/").count()) > 0);

  await page.goto(BASE + "/doctors/kamran-malik-005");
  await page.waitForSelector("text=Book without an account", { timeout: 20000 });
  check("doctor page offers booking without an account", true);

  for (const path of ["/patient/dashboard", "/doctor/dashboard", "/admin/dashboard"]) {
    await page.goto(BASE + path);
    await page.waitForURL("**/login**", { timeout: 15000 });
    check(`${path} asks signed-out visitors to sign in`, true);
  }
  const cron = await page.request.get(BASE + "/api/cron/outbox");
  check("delivery endpoint refuses unauthenticated calls", cron.status() === 401);
  const headers = (await page.request.get(BASE + "/")).headers();
  check("security headers present", headers["x-content-type-options"] === "nosniff" && headers["x-frame-options"] === "DENY");

  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  m.on("pageerror", (e) => errors.push(`mobile: ${e.message}`));
  await m.goto(BASE + "/");
  await m.click('button[aria-label="Open menu"]');
  check("mobile menu opens", await m.locator("#mobile-nav").isVisible());

  check("no browser errors", errors.length === 0);
  if (errors.length) console.log(errors.slice(0, 10).join("\n"));
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((r) => r.startsWith("FAIL")).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(results.join("\n")); console.error(e); process.exit(1); });
