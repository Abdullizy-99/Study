import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { logoutStudent } from "@/app/student/actions";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

/** Used on every Practice page except the live runner, which has its own sticky header - no
 * point competing with it, and logging out isn't something to invite mid-timer anyway. */
export function PracticeHeader() {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Logo href="/practice" />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/practice/settings">
              <Settings /> Settings
            </Link>
          </Button>
          <form action={logoutStudent}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut /> Log out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
