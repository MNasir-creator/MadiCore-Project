// End-to-end messaging. Needs the doctor workflow state from tests/e2e/doctor-workflow.cjs stage 1
// (approved doctor, patient booking confirmed).
//   E2E_BASE_URL=http://localhost:3000 node tests/e2e/messaging.cjs
const path = require("node:path");
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS_DIR ?? "test-results";
const results = [];
const check = (name, cond) => results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);
const ACCOUNTS = {
  admin: ["e2e.admin@medicore.test", "E2E-test-password-3", "/admin/dashboard"],
  doctor: ["e2e.doctor@medicore.test", "E2E-test-password-2", "/doctor/dashboard"],
  patient: ["e2e.patient@medicore.test", "E2E-test-password-1", "/patient/dashboard"],
};

(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const errors = [];
  async function signIn(who) {
    const page = await (await browser.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    await page.goto(BASE + "/login");
    await page.waitForSelector("button[type=submit]:not([disabled])");
    await page.fill("#email", ACCOUNTS[who][0]);
    await page.fill("#password", ACCOUNTS[who][1]);
    await Promise.all([page.waitForURL(`**${ACCOUNTS[who][2]}**`, { timeout: 30000 }), page.click("button[type=submit]")]);
    return page;
  }

  const patient = await signIn("patient");
  await patient.goto(BASE + "/patient/messages");
  await patient.waitForSelector('h1:has-text("Messages")');
  const existing = patient.locator('nav[aria-label="Conversations"] a', { hasText: "Dr Danish Test" });
  if (await existing.count()) {
    check("patient can start a conversation with their doctor (already started)", true);
    await Promise.all([patient.waitForURL("**/patient/messages?c=**"), existing.first().click()]);
  } else {
    check("patient can start a conversation with their doctor", (await patient.locator("#start-with option").count()) >= 1);
    const demoOffered = await patient.locator("#start-with option", { hasText: "Dr." }).count();
    check("demo doctors aren't offered", demoOffered === 0);
    await Promise.all([patient.waitForURL("**/patient/messages?c=**"), patient.click('button:has-text("Start conversation")')]);
  }
  await patient.waitForSelector("text=Live", { timeout: 20000 });
  check("conversation opens with a live connection", true);
  const convUrl = patient.url();

  const doctor = await signIn("doctor");
  await doctor.goto(BASE + "/doctor/messages?c=" + convUrl.split("c=")[1]);
  await doctor.waitForSelector("text=Live", { timeout: 20000 });

  // patient → doctor, live
  await patient.fill("#chat-input", "Hello doctor, is it fine to take my usual medicine before the visit?");
  await patient.keyboard.press("Enter");
  await patient.waitForSelector("text=is it fine to take my usual medicine");
  await doctor.waitForSelector("text=is it fine to take my usual medicine", { timeout: 15000 });
  check("doctor receives the message live, without reloading", true);

  // doctor → patient with an attachment, live
  await doctor.setInputFiles("#chat-file", path.join(__dirname, "fixtures", "licence-test.pdf"));
  await doctor.fill("#chat-input", "Yes, continue it. Here is a leaflet.");
  await doctor.click('button[aria-label="Send"]');
  await doctor.waitForSelector("text=Here is a leaflet");
  await patient.waitForSelector("text=Here is a leaflet", { timeout: 15000 });
  check("patient receives the reply live", true);
  check("attachment shows in the thread", (await patient.locator("a:has-text('licence-test.pdf')").count()) === 1);
  const href = await patient.locator("a:has-text('licence-test.pdf')").getAttribute("href");
  const att = await patient.request.get(BASE + href, { maxRedirects: 0 });
  check("attachment opens via a short-lived signed link", att.status() === 303 && /token=/.test(att.headers()["location"] ?? ""));
  await patient.locator("li", { hasText: "is it fine to take my usual medicine" }).locator("text=· Read").waitFor({ timeout: 15000 });
  check("sender sees their message was read", true);
  await doctor.screenshot({ path: `${SHOTS}/e2e-chat-doctor.png` });
  await patient.screenshot({ path: `${SHOTS}/e2e-chat-patient.png` });

  // validation
  await patient.fill("#chat-input", "   ");
  check("blank messages can't be sent", await patient.locator('button[aria-label="Send"]').isDisabled());
  await patient.setInputFiles("#chat-file", { name: "virus.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await patient.waitForSelector("text=Attach a PDF, JPG or PNG.");
  check("unsupported file types are refused", true);

  // notifications and unread badge
  const other = await doctor.context().newPage();
  await other.goto(BASE + "/doctor/messages");
  check("conversation listed with the last message", (await other.locator("text=Here is a leaflet").count()) > 0);
  await patient.goto(BASE + "/patient/notifications");
  check("patient was notified without the message text", (await patient.locator("text=New message").count()) > 0 && (await patient.locator("text=leaflet").count()) === 0);

  // privacy: admin and signed-out users can't read the chat or attachment
  const admin = await signIn("admin");
  const adminAtt = await admin.request.get(BASE + href, { maxRedirects: 0 });
  check("admin can't open the attachment", adminAtt.status() === 404);
  await admin.goto(BASE + "/patient/messages?c=" + convUrl.split("c=")[1]);
  check("admin can't read the conversation", (await admin.locator("text=Here is a leaflet").count()) === 0);
  const anon = await (await browser.newContext()).request.get(BASE + href, { maxRedirects: 0 });
  check("signed-out request gets nothing", anon.status() === 404);

  // the cron endpoint refuses callers without the secret
  const cron = await (await browser.newContext()).request.get(BASE + "/api/cron/outbox");
  check("delivery endpoint refuses unauthenticated calls", cron.status() === 401);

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
