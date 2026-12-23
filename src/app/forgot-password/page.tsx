import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { StudentForgotPasswordForm } from "@/components/student-forgot-password-form";
import { Card, CardContent } from "@/components/ui/card";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-bold tracking-tight">Reset your password</h1>
          <p className="mt-2 text-muted-foreground">
            There&apos;s no email on file to send a reset link to, so type the full name and serial number you registered with, then choose a new password.
          </p>
          <Card className="mt-6">
            <CardContent className="p-6">
              <StudentForgotPasswordForm />
            </CardContent>
          </Card>
          <p className="mt-6 text-center text-sm">
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Back to log in
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
