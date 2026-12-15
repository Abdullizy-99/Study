import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ConnectAIForm } from "@/components/connect-ai-form";
import { PageHeading } from "@/components/page-heading";
import { PracticeHeader } from "@/components/practice-header";
import { getKeyStatus } from "@/lib/student-ai-keys";
import { requireStudent } from "@/lib/practice-gate";

export const dynamic = "force-dynamic";

export default async function ConnectAIPage() {
  const student = await requireStudent();
  const status = await getKeyStatus(student.id);

  return (
    <div className="min-h-screen">
      <PracticeHeader />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to practice
        </Link>
        <PageHeading title="Connect your AI" description="Practice tests are written by AI, so bring your own free key - it's yours, and it's never shared with anyone else." />
        <ConnectAIForm initialStatus={status} />
      </main>
    </div>
  );
}
