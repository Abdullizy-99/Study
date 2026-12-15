import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PracticeForm } from "@/components/practice-form";
import { PageHeading } from "@/components/page-heading";
import { PracticeHeader } from "@/components/practice-header";
import { requireKeys, requireStudent } from "@/lib/practice-gate";

export const dynamic = "force-dynamic";

export default async function NewPracticePage() {
  const student = await requireStudent();
  await requireKeys(student.id);

  return (
    <div className="min-h-screen">
      <PracticeHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to practice
        </Link>
        <PageHeading title="New practice test" description="Upload your material, then choose how many of each question type to write. You won't see the answers until you finish." />
        <PracticeForm />
      </main>
    </div>
  );
}
