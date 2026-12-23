import Link from "next/link";
import { Settings } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

/** Used on every Practice page except the live runner, which has its own sticky header - no
 * point competing with it. Just the gear icon (no label) and no logout here - logging out now
 * lives inside Settings instead, since putting it right next to the logo invited mis-taps. */
export function PracticeHeader() {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Logo href="/practice" />
        <Button asChild variant="ghost" size="icon" aria-label="Settings">
          <Link href="/practice/settings">
            <Settings />
          </Link>
        </Button>
      </div>
    </header>
  );
}
