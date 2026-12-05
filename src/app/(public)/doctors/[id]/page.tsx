import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { UserRoundSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Doctor profile" };

export default function DoctorDetailPage({ params }: PageProps<"/doctors/[id]">) {
  return (
    <div className="container-page py-12">
      <Suspense fallback={<div className="h-48 animate-pulse rounded-panel bg-apricot-50" />}>
        <DoctorProfile params={params} />
      </Suspense>
    </div>
  );
}

async function DoctorProfile({ params }: { params: Promise<{ id: string }> }) {
  await params;
  // Phase 3: load from doctor_directory_profiles (published only) and render biography,
  // qualifications, schedule, verified reviews and labelled outcome statistics.
  return (
    <EmptyState
      icon={UserRoundSearch}
      title="This profile isn't available"
      description="Doctor profiles are served from the clinic database, which is connected in the next build phase. Search the directory to find another doctor."
      action={
        <Button asChild variant="outline">
          <Link href="/find-doctor">Back to Find a doctor</Link>
        </Button>
      }
    />
  );
}
