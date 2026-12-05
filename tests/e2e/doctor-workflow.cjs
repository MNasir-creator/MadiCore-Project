// End-to-end doctor workflow, in two stages around one SQL step (see tests/e2e/fixtures.sql):
//   stage 1: admin approves the applicant → doctor adds hours → admin publishes → patient books →
//            doctor confirms; role isolation checks.
//   (SQL)    move the confirmed test visit so it has started.
//   stage 2: doctor writes the consultation → drafts, checks and finalises a prescription →
//            patient sees the record and downloads the PDF; access checks on the PDF.
//   STAGE=1 E2E_BASE_URL=http://localhost:3000 node tests/e2e/doctor-workflow.cjs
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS_DIR ?? "test-results";
const STAGE = process.env.STAGE ?? "1";
const results = [];
const check = (name, cond) => results.push(`${cond ? "PASS" : "FAIL"}  ${name}`);

const ACCOUNTS = {
  admin: ["e2e.admin@medicore.test", "E2E-test-password-3"],
  doctor: ["e2e.doctor@medicore.test", "E2E-test-password-2"],
  patient: ["e2e.patient@medicore.test", "E2E-test-password-1"],
};

(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const errors = [];

  async function signIn(who, landing) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    page.on("dialog", (d) => d.accept());
    await page.goto(BASE + "/login");
    await page.waitForSelector("button[type=submit]:not([disabled])");
    await page.fill("#email", ACCOUNTS[who][0]);
    await page.fill("#password", ACCOUNTS[who][1]);
    await Promise.all([page.waitForURL(`**${landing}**`, { timeout: 30000 }), page.click("button[type=submit]")]);
    return page;
  }

  if (STAGE === "1") {
    // Before approval the applicant only sees the application page
    const applicant = await signIn("doctor", "/application");
    check("applicant lands on the application status page", true);
    await applicant.goto(BASE + "/doctor/dashboard");
    await applicant.waitForURL("**/application**");
    check("applicant can't open the doctor portal before approval", true);

    // Admin reviews and approves
    const admin = await signIn("admin", "/admin/dashboard");
    await admin.goto(BASE + "/admin/doctors");
    await admin.waitForSelector("text=Dr Danish Test");
    check("admin sees the pending application", (await admin.locator("text=PMDC-E2E").count()) > 0);
    await admin.screenshot({ path: `${SHOTS}/e2e-admin-applications.png`, fullPage: true });
    await admin.click('button:has-text("Reject")');
    check("reject needs a reason first", await admin.locator('button:has-text("Reject application")').isDisabled());
    await admin.click('button:has-text("Back")');
    await admin.click('button:has-text("Approve")');
    await admin.waitForSelector("text=Not yet listed");
    check("admin approves; the doctor appears as not yet listed", (await admin.locator("text=PMDC-E2E").count()) === 0);

    // Doctor signs in again and adds hours on every day
    await applicant.context().close();
    const doctor = await signIn("doctor", "/doctor/dashboard");
    check("approved doctor lands on the doctor dashboard", true);
    await doctor.goto(BASE + "/doctor/availability");
    await doctor.waitForSelector("text=No hours yet");
    await doctor.selectOption("#dayOfWeek", "1");
    await doctor.fill("#startTime", "13:00");
    await doctor.fill("#endTime", "12:00");
    await doctor.click('button:has-text("Add hours")');
    await doctor.waitForSelector("#endTime-error");
    check("end-before-start is rejected inline", true);
    for (let day = 0; day < 7; day++) {
      await doctor.selectOption("#dayOfWeek", String(day));
      await doctor.fill("#startTime", "09:00");
      await doctor.fill("#endTime", "21:00");
      await doctor.selectOption("#slotMinutes", "30");
      await doctor.click('button:has-text("Add hours")');
      await doctor.waitForFunction(
        (n) => document.body.innerText.split("30-minute appointments").length - 1 >= n,
        day + 1,
      );
    }
    check("doctor adds weekly hours for all seven days", (await doctor.locator("text=30-minute appointments").count()) === 7);
    await doctor.click('button:has-text("Add hours")');
    await doctor.waitForSelector("text=This overlaps hours you already have");
    check("overlapping hours are refused", true);
    await doctor.screenshot({ path: `${SHOTS}/e2e-doctor-availability.png`, fullPage: true });

    // Doctor edits the public profile
    await doctor.goto(BASE + "/doctor/profile");
    await doctor.fill("#biography", "Cardiologist with a focus on prevention and blood pressure.");
    await doctor.fill("#languages", "Urdu, English");
    await doctor.fill("#consultationFee", "3000");
    await doctor.click('button:has-text("Save profile")');
    await doctor.waitForSelector("text=Profile saved.");
    check("doctor saves the public profile", true);

    // Admin publishes
    await admin.goto(BASE + "/admin/doctors");
    await admin.click('button:has-text("Publish")');
    await admin.waitForSelector('button:has-text("Hide listing")');
    const href = await admin.locator('a:has-text("View public profile")').getAttribute("href");
    check("admin publishes the profile", Boolean(href));

    // Patient records an allergy, then books
    const patient = await signIn("patient", "/patient/dashboard");
    await patient.goto(BASE + "/patient/profile");
    await patient.fill("#allergies", "Penicillin");
    await patient.click("text=Save profile");
    await patient.waitForSelector("text=Profile saved.");
    await patient.goto(BASE + href);
    await patient.waitForSelector("text=Dr Danish Test");
    check("published profile shows the bio", (await patient.locator("text=focus on prevention").count()) > 0);
    check("real doctor is not labelled synthetic", (await patient.locator("text=Synthetic demonstration profile").count()) === 0);
    await patient.waitForSelector("text=Confirm booking");
    const days = patient.locator('[aria-labelledby="day-label"] button');
    await days.nth(Math.min(2, (await days.count()) - 1)).click();
    await patient.locator('[role="radiogroup"] button').first().click();
    await patient.fill("#visit-reason", "Chest tightness on exertion");
    await Promise.all([patient.waitForURL("**/patient/appointments?booked=**", { timeout: 30000 }), patient.click("text=Confirm booking")]);
    await patient.waitForSelector("text=Your appointment is booked");
    check("patient booking with a real doctor starts as awaiting confirmation", (await patient.locator("text=Awaiting confirmation").count()) > 0);
    await patient.goto(BASE + "/doctor/dashboard");
    await patient.waitForURL("**/patient/dashboard**");
    check("patient can't open the doctor portal", true);

    // Doctor confirms from the dashboard
    await doctor.goto(BASE + "/doctor/dashboard");
    await doctor.waitForSelector("text=Pending requests");
    check("pending request appears on the dashboard", (await doctor.locator("text=Esha Test").count()) > 0);
    await doctor.screenshot({ path: `${SHOTS}/e2e-doctor-dashboard.png`, fullPage: true });
    await doctor.locator('button:has-text("Confirm")').first().click();
    await doctor.waitForSelector("text=No requests waiting for you.");
    check("doctor confirms the booking", true);
    await doctor.goto(BASE + "/doctor/appointments?view=month");
    await doctor.waitForSelector("text=Calendar");
    check("month view shows the visit", (await doctor.locator("text=1 visit").count()) > 0);
    await doctor.goto(BASE + "/doctor/appointments?view=month&status=confirmed");
    await doctor.click('a[aria-label*="1 appointment"]');
    await doctor.waitForURL("**view=day**");
    await doctor.waitForSelector("text=Esha Test");
    check("day view (from the month grid) lists the confirmed visit", true);
    check("future visit offers no check-in yet", (await doctor.locator('button:has-text("Check in")').count()) === 0);
    await doctor.screenshot({ path: `${SHOTS}/e2e-doctor-calendar.png`, fullPage: true });
    await doctor.goto(BASE + "/admin/doctors");
    await doctor.waitForURL("**/doctor/dashboard**");
    check("doctor can't open the admin portal", true);

    await patient.goto(BASE + "/patient/notifications");
    check("patient is told the booking is confirmed", (await patient.locator("text=Appointment confirmed").count()) > 0);
  } else {
    const doctor = await signIn("doctor", "/doctor/dashboard");
    await doctor.goto(BASE + "/doctor/consultations");
    await doctor.click('a:has-text("Write notes")');
    await doctor.waitForURL("**/doctor/consultations/**");
    check("started visit appears under visits without notes", true);
    await doctor.click('button:has-text("Save consultation")');
    await doctor.waitForSelector("#diagnosis-error");
    check("diagnosis is required", true);
    await doctor.fill("#diagnosis", "Stable angina, suspected");
    await doctor.fill("#clinicalNotes", "Exertional chest tightness for 3 weeks. BP 142/90.");
    await doctor.fill("#treatmentPlan", "Exercise ECG; start aspirin; review in 2 weeks.");
    await doctor.click('button:has-text("Save consultation")');
    await doctor.waitForSelector("text=Consultation saved.");
    check("doctor saves the consultation", true);
    await doctor.reload();
    await doctor.waitForSelector('button:has-text("Save consultation"):not([disabled])');
    check("consultation persists", (await doctor.inputValue("#diagnosis")) === "Stable angina, suspected");
    check("allergies are shown next to the notes", (await doctor.locator("text=Penicillin").count()) > 0);

    await Promise.all([doctor.waitForURL("**/doctor/prescriptions/**", { timeout: 30000 }), doctor.click('button:has-text("Write prescription")')]);
    await doctor.waitForSelector("text=Draft, not visible to the patient");
    check("prescription draft created from the consultation", true);
    await doctor.click('button:has-text("Add medicine")');
    await doctor.waitForSelector("#medicineName-error");
    check("medicine line needs all parts", true);
    await doctor.fill("#medicineName", "Aspirin 75 mg");
    await doctor.fill("#dosage", "1 tablet");
    await doctor.fill("#frequency", "Once daily");
    await doctor.fill("#duration", "30 days");
    await doctor.fill("#itemInstructions", "After breakfast");
    await doctor.click('button:has-text("Add medicine")');
    await doctor.waitForSelector("text=1. Aspirin 75 mg");
    await doctor.fill("#medicineName", "Glyceryl trinitrate spray");
    await doctor.fill("#dosage", "1 spray");
    await doctor.fill("#frequency", "As needed for chest pain");
    await doctor.selectOption("#route", "Sublingual");
    await doctor.fill("#duration", "30 days");
    await doctor.click('button:has-text("Add medicine")');
    await doctor.waitForSelector("text=2. Glyceryl trinitrate spray");
    await doctor.locator('li:has-text("Glyceryl trinitrate") button:has-text("Remove")').click();
    await doctor.waitForSelector("text=2. Glyceryl trinitrate spray", { state: "detached" });
    check("doctor adds and removes medicines on the draft", true);
    const rxUrl = doctor.url();
    const rxId = rxUrl.split("/").pop();

    // The patient can't see the draft yet
    const patient = await signIn("patient", "/patient/dashboard");
    await patient.goto(BASE + "/patient/prescriptions");
    check("patient can't see the draft", (await patient.locator("text=Aspirin").count()) === 0);
    const draftPdf = await patient.request.get(`${BASE}/api/prescriptions/${rxId}/pdf`);
    check("draft PDF is not served", draftPdf.status() === 404);

    await doctor.screenshot({ path: `${SHOTS}/e2e-prescription-draft.png`, fullPage: true });
    await doctor.click('button:has-text("Finalise and share")');
    await doctor.waitForSelector("text=Download PDF");
    check("doctor finalises the prescription", (await doctor.locator('button:has-text("Add medicine")').count()) === 0);
    const docPdf = await doctor.request.get(`${BASE}/api/prescriptions/${rxId}/pdf`);
    check("prescriber can download the PDF", docPdf.status() === 200);

    // Patient side
    await patient.goto(BASE + "/patient/prescriptions");
    check("patient sees the finalised prescription", (await patient.locator("text=Aspirin 75 mg").count()) > 0);
    const pdf = await patient.request.get(`${BASE}/api/prescriptions/${rxId}/pdf`);
    const body = await pdf.body();
    check("patient downloads a PDF", pdf.status() === 200 && body.subarray(0, 5).toString() === "%PDF-");
    check("PDF is not cached", (pdf.headers()["cache-control"] ?? "").includes("no-store"));
    await patient.goto(BASE + "/patient/records");
    check("patient sees the diagnosis and plan", (await patient.locator("text=Stable angina, suspected").count()) > 0);
    check("patient doesn't see private clinical notes", (await patient.locator("text=BP 142/90").count()) === 0);
    await patient.goto(BASE + "/patient/notifications");
    check("patient is notified of the prescription", (await patient.locator("text=New prescription available").count()) > 0);
    await patient.screenshot({ path: `${SHOTS}/e2e-patient-prescriptions.png`, fullPage: true });

    // Admin is not a treating doctor: no access to the PDF; signed-out visitors neither
    const admin = await signIn("admin", "/admin/dashboard");
    const adminPdf = await admin.request.get(`${BASE}/api/prescriptions/${rxId}/pdf`);
    check("admin (not treating) can't download the prescription", adminPdf.status() === 404);
    const anon = await (await browser.newContext()).request.get(`${BASE}/api/prescriptions/${rxId}/pdf`);
    check("signed-out request gets nothing", anon.status() === 404);

    // Doctor marks the visit complete; patient chart shows it
    await doctor.goto(BASE + "/doctor/dashboard");
    await doctor.locator('button:has-text("Mark completed")').first().click();
    await doctor.waitForSelector('button:has-text("Mark completed")', { state: "detached" });
    check("doctor completes the visit", true);
    await doctor.goto(BASE + "/doctor/patients");
    await doctor.click("text=Esha Test");
    await doctor.waitForURL("**/doctor/patients/**");
    check("patient chart lists the prescription", (await doctor.locator("text=Finalised").count()) > 0);
    await doctor.screenshot({ path: `${SHOTS}/e2e-patient-chart.png`, fullPage: true });
  }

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
