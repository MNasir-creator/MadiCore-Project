import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/legal-page";

export const metadata: Metadata = { title: "Terms and conditions" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and conditions"
      lead="The rules for using MediCore. Please read them before creating an account."
      updated="5 December 2026"
      sections={[
        {
          id: "service",
          title: "What MediCore is",
          body: (
            <p>
              MediCore is an academic demonstration of a clinic management platform. It isn&apos;t a live healthcare
              service. Doctor profiles marked as demonstration profiles are synthetic and aren&apos;t real healthcare
              professionals, and bookings with them aren&apos;t real appointments.
            </p>
          ),
        },
        {
          id: "emergencies",
          title: "Not for emergencies",
          body: <p>Don&apos;t use MediCore in an emergency. Call 1122 or go to the nearest emergency department.</p>,
        },
        {
          id: "advice",
          title: "No medical advice",
          body: (
            <p>
              Specialty suggestions, doctor matching and any illustrative statistics help you find a doctor. They
              aren&apos;t a diagnosis or a recommendation for treatment.
            </p>
          ),
        },
        {
          id: "accounts",
          title: "Your account",
          body: (
            <ul>
              <li>Give accurate details and keep your password private.</li>
              <li>You&apos;re responsible for activity on your account.</li>
              <li>Doctor accounts become active only after an administrator verifies the application.</li>
              <li>We may suspend accounts that misuse the service or try to access other people&apos;s data.</li>
            </ul>
          ),
        },
        {
          id: "appointments",
          title: "Appointments and cancellations",
          body: (
            <p>Cancellation and rescheduling windows are set by the clinic and shown before you confirm a booking.</p>
          ),
        },
        {
          id: "payments",
          title: "Fees and payments",
          body: (
            <p>
              Fees are shown in Pakistani rupees. An invoice is marked paid only when the clinic confirms the payment.
            </p>
          ),
        },
      ]}
    />
  );
}
