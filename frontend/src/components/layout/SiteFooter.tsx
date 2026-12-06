import { ThemeToggle } from "@/components/ui/ThemeToggle";

// The logged-out pages' bottom bar (sign in, sign up, the legal pages). The
// theme is a setting you reach for once, not on every visit, so it sits out
// of the way down here rather than competing with Log in and Sign up in the
// header [04: novelty is an exclamation mark].
export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-end px-4 py-3 sm:justify-start sm:px-6">
      <ThemeToggle />
    </footer>
  );
}
