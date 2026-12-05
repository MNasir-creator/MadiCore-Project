import { PageHeader } from "@/components/shared/page-header";

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

export function LegalPage({
  title,
  lead,
  updated,
  sections,
}: {
  title: string;
  lead: string;
  updated: string;
  sections: LegalSection[];
}) {
  return (
    <>
      <PageHeader title={title} lead={lead}>
        <p className="mt-4 text-sm text-ink-600">Last updated {updated}</p>
      </PageHeader>
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[15rem_1fr]">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-24 grid gap-1 text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-control px-2 py-1.5 text-ink-600 hover:bg-apricot-50 hover:text-teal-600"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-prose">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 border-b border-line py-6 first:pt-0 last:border-0">
              <h2 className="text-xl font-bold">{s.title}</h2>
              <div className="mt-3 space-y-3 text-[1.02rem] [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
