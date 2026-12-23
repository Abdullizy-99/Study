import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";
import { logoutStudent } from "@/app/student/actions";
import { AccountSecurityCard } from "@/components/account-security-card";
import { ChangePasswordForm } from "@/components/change-password-form";
import { PageHeading } from "@/components/page-heading";
import { PracticeHeader } from "@/components/practice-header";
import { RecoveryCardDownload } from "@/components/recovery-card-download";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatSerial, recentLoginEvents } from "@/lib/student-auth";
import { requireStudent } from "@/lib/practice-gate";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const student = await requireStudent();
  const events = await recentLoginEvents(student.id);

  return (
    <div className="min-h-screen">
      <PracticeHeader />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to practice
        </Link>
        <PageHeading title="Settings" description="Your account, password, and sign-in security." />

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 p-6 sm:p-8">
              <h2 className="text-lg font-bold">Your account</h2>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Name</p>
                <p className="font-semibold">{student.full_name}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Serial number</p>
                <p className="font-mono text-lg tracking-wider">{formatSerial(student.serial)}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                There&apos;s no email on file, so this serial number is the only way to log in or reset a forgotten password. Download a copy and keep it somewhere safe.
              </p>
              <RecoveryCardDownload fullName={student.full_name} serialFormatted={formatSerial(student.serial)} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 p-6 sm:p-8">
              <h2 className="text-lg font-bold">Change password</h2>
              <ChangePasswordForm />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 sm:p-8">
              <h2 className="mb-4 text-lg font-bold">Security</h2>
              <AccountSecurityCard events={events} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6 sm:p-8">
              <div>
                <h2 className="text-lg font-bold">Log out</h2>
                <p className="text-sm text-muted-foreground">Signs out this device only.</p>
              </div>
              <form action={logoutStudent}>
                <Button type="submit" variant="outline">
                  <LogOut /> Log out
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
