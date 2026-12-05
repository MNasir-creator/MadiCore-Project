import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "About MediCore",
  description: "Why MediCore exists and how it uses information and communication technology in community healthcare.",
};

const shifts = [
  { from: "Paper registers at the front desk", to: "Patients register once and keep their own details current" },
  { from: "Files that stay in one room", to: "Records the treating doctor can open from any clinic" },
  { from: "Handwritten prescriptions", to: "Legible prescriptions that can't be altered after signing" },
  { from: "Phoning to find a free slot", to: "Live availability with bookings that can't collide" },
  { from: "Stock counted at month end", to: "A medicine ledger with expiry and low-stock alerts" },
  { from: "Monthly reports assembled by hand", to: "Clinic figures calculated directly from the records" },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="About MediCore"
        lead="MediCore is a healthcare management platform for a community clinic in Islamabad and Rawalpindi. It shows how information and communication technology can make everyday care simpler, safer and better organised."
      />
      <div className="container-page grid gap-14 py-14 lg:grid-cols-[1fr_1.1fr]">
        <div className="max-w-prose space-y-4 text-[1.05rem]">
          <h2 className="text-2xl font-bold">Why we built it</h2>
          <p>
            Community clinics carry a lot of administrative weight. Registration, scheduling, notes, prescriptions,
            billing and stock usually live in different notebooks and spreadsheets, and patients carry their history
            around in carrier bags.
          </p>
          <p>
            MediCore brings these jobs into one system with three separate spaces: one for patients, one for doctors and
            one for the clinic team. Each person sees what they need, and nothing they shouldn&apos;t.
          </p>
          <h2 className="pt-4 text-2xl font-bold">An academic project, built properly</h2>
          <p>
            MediCore is an ICT course project. It is built the way production software is: database-enforced access
            rules, private document storage, an audit trail and automated tests.
          </p>
          <p>
            The doctor directory currently uses <strong>synthetic demonstration profiles</strong>. Each one is clearly
            labelled and none is a real healthcare professional. Before MediCore could be used with real patients, it
            would need a review against Pakistani law and Islamabad Healthcare Regulatory Authority requirements.
          </p>
        </div>
        <section aria-labelledby="shift-heading">
          <h2 id="shift-heading" className="text-2xl font-bold">
            What changes for a clinic
          </h2>
          <table className="mt-5 w-full text-left text-[0.95rem]">
            <thead>
              <tr className="border-b-2 border-apricot-300">
                <th scope="col" className="py-2 pr-4 font-semibold text-ink-600">
                  Before
                </th>
                <th scope="col" className="py-2 font-semibold text-teal-700">
                  With MediCore
                </th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((s) => (
                <tr key={s.from} className="border-b border-line align-top">
                  <td className="py-3 pr-4 text-ink-600">{s.from}</td>
                  <td className="py-3 font-semibold">{s.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
