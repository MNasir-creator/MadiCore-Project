import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      lead="What MediCore collects, why, who can see it, and the choices you have."
      updated="5 December 2026"
      sections={[
        {
          id: "status",
          title: "Project status",
          body: (
            <>
              <p>
                MediCore is an academic demonstration. Use only made-up details when you try it. Please don&apos;t enter
                real medical information.
              </p>
              <p>
                The technical safeguards described here are real, but they don&apos;t by themselves make MediCore
                compliant with any law. Before real patients could use it, the clinic would need a legal review covering
                Pakistani data protection requirements, Islamabad Healthcare Regulatory Authority rules and where the
                data is hosted.
              </p>
            </>
          ),
        },
        {
          id: "collect",
          title: "What we collect",
          body: (
            <ul>
              <li>Account details: name, email, phone number and date of birth.</li>
              <li>Details you choose to add: address, emergency contact, allergies, relevant history.</li>
              <li>Care records created by your doctors: consultations, diagnoses, prescriptions and reports.</li>
              <li>Appointments, invoices and payments.</li>
              <li>Messages between you and doctors you have an appointment with.</li>
              <li>Security logs of sensitive actions, such as opening a document.</li>
            </ul>
          ),
        },
        {
          id: "who",
          title: "Who can see your information",
          body: (
            <ul>
              <li>You can see your own profile, appointments, records, prescriptions and invoices.</li>
              <li>Doctors can see records of patients they are treating, and no one else&apos;s.</li>
              <li>Reception staff see scheduling details but not clinical notes.</li>
              <li>Pharmacy staff see only what they need to dispense a prescription.</li>
              <li>
                Administrators manage accounts and billing. They don&apos;t automatically read your private
                conversations.
              </li>
            </ul>
          ),
        },
        {
          id: "ai",
          title: "Doctor matching and AI",
          body: (
            <p>
              When you describe a concern, MediCore first matches it against a fixed list of keywords on our own
              servers. If an external AI service is ever used to improve suggestions, we will ask your permission first
              and send only the text you typed, never your name or records. Suggestions are not a diagnosis.
            </p>
          ),
        },
        {
          id: "notifications",
          title: "Email and SMS",
          body: (
            <p>
              Emails and text messages contain only what&apos;s needed, such as &ldquo;You have a new
              prescription&rdquo;, with a link to sign in. They never include diagnoses or medicine names. You can turn
              email and SMS off in your profile.
            </p>
          ),
        },
        {
          id: "security",
          title: "How we protect it",
          body: (
            <ul>
              <li>Access rules are enforced inside the database for every request.</li>
              <li>Documents are kept in private storage and opened through links that expire after a minute.</li>
              <li>Passwords are handled by our authentication provider and never stored by MediCore.</li>
              <li>Connections are encrypted in transit.</li>
            </ul>
          ),
        },
        {
          id: "rights",
          title: "Your choices",
          body: (
            <p>
              You can update your profile at any time and ask us to export or delete your account through the contact
              page. Some records may need to be kept for a period after deletion where clinical record-keeping rules
              require it.
            </p>
          ),
        },
      ]}
    />
  );
}
