import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLenis } from "lenis/react";
import { ArrowUpRight, BellRing, CircleQuestionMark, Download, MapPin, Mail, ScrollText, Shield, ShieldCheck, SunMoon, Trash2, UserRound, X } from "lucide-react";
import { FaGithub, FaInstagram } from "react-icons/fa";
import { OUT_MS } from "@/lib/motion";
import { promptInstall, useCanInstall } from "@/lib/installPrompt";
import { isAppleMobile, isInstalled } from "@/lib/push";
import { hasGeolocation, useLocationPermission } from "@/lib/useLocationPermission";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { NotificationSetting } from "@/components/posts/NotificationPrompt";

const HELP_LINKS = [
  { label: "Email", icon: Mail, href: "https://mail.google.com/mail/?view=cm&to=jyofoodsharing@gmail.com&su=Jyo Support" },
  { label: "Instagram", icon: FaInstagram, href: "https://www.instagram.com/jyo_food_sharing" },
  { label: "GitHub", icon: FaGithub, href: "https://github.com/chandan-1427/jyo" },
  { label: "Privacy", icon: Shield, href: "/privacy" },
  { label: "Terms", icon: ScrollText, href: "/terms" },
];

function Section({
  icon,
  title,
  description,
  action,
  className,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: ReactNode;
  // Sits at the end of the title row, for a control small enough to live there.
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={className}>
      <div className="flex items-center gap-3">
        <span className="text-leaf [&>svg]:size-5" aria-hidden="true">
          {icon}
        </span>
        <h3 className="translate-y-[3px] font-display text-lg font-semibold">{title}</h3>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {description && <p className="mt-1.5 leading-relaxed text-fg-muted">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

// A native <dialog> opened as a modal, docked to the right edge: the browser
// traps focus, makes the page behind inert and closes it on Escape, like
// Dialog. It slides in from the side it lives on [06]; phones get the full
// width, wider screens a 28rem panel. Rendered only while open. It leaves
// the way it came, slower than it arrived (500ms against 300ms) by request,
// and the parent unmounts it once that has played. With reduced motion it
// just goes.
const EXIT_MS = OUT_MS;
export function SettingsPanel({
  email,
  isAdmin,
  onClose,
  onDeleteAccount,
}: {
  email?: string | null;
  isAdmin?: boolean;
  onClose: () => void;
  onDeleteAccount: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const lenis = useLenis();
  const [closing, setClosing] = useState(false);
  const exitTimer = useRef(0);
  const canInstall = useCanInstall();
  const location = useLocationPermission();
  // iPhones have no install button to press, only Share then Add to Home
  // Screen. In development the row always shows, with what the browser said,
  // so the install flow can be checked again and again.
  const showInstall = !isInstalled() && (canInstall || isAppleMobile() || import.meta.env.DEV);

  useEffect(() => {
    ref.current?.showModal();
    return () => window.clearTimeout(exitTimer.current);
  }, []);

  const requestClose = () => {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onClose();
    setClosing(true);
    exitTimer.current = window.setTimeout(onClose, EXIT_MS);
  };

  // Lenis would keep scrolling the page under the panel.
  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      data-closing={closing || undefined}
      // Escape would close it at once; take it through the same exit.
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      // The panel covers the whole box, so a click on the dialog itself is the backdrop.
      onClick={(e) => e.target === e.currentTarget && requestClose()}
      className={
        "settings-panel m-0 ml-auto h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-raised text-fg shadow-lift ring-1 ring-inset ring-fg/[0.06] [--field-bg:var(--color-canvas)] [--scrollbar-track:var(--color-raised)] " +
        "sm:max-w-md sm:rounded-l-2xl " +
        "backdrop:bg-black/60 backdrop:backdrop-blur-[2px] backdrop:transition-opacity backdrop:duration-200 data-closing:backdrop:opacity-0 " +
        "transition-[opacity,translate] duration-(--motion-in) ease-(--ease-settle) motion-reduce:transition-none " +
        "starting:translate-x-full motion-reduce:starting:translate-x-0 motion-reduce:starting:opacity-0 " +
        "data-closing:translate-x-full data-closing:duration-(--motion-out)"
      }
    >
      <div className="flex min-h-full flex-col">
        <div className="sticky top-0 z-10 flex items-center justify-end gap-4 bg-raised px-6 py-2">
          {/* No visible title: the sections name themselves. It stays for
              screen readers, which announce it when the panel opens. */}
          <h2 id={titleId} className="sr-only">
            Settings
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close settings"
            className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-lifted hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-7 px-6 pb-8">
          <NotificationSetting>
            {({ action, note }) => (
              <Section icon={<BellRing />} title="Notifications" action={action}>
                {note}
              </Section>
            )}
          </NotificationSetting>

          {showInstall && (
            <Section
              icon={<Download />}
              title="Install app"
              description={
                canInstall
                  ? "Open Jyo from your home screen, like any other app."
                  : isAppleMobile()
                    ? "Tap Share, then Add to Home Screen."
                    : "The browser hasn't offered to install Jyo (shown in development only)."
              }
              action={
                canInstall && (
                  <Button size="sm" onClick={() => void promptInstall()}>
                    Install
                  </Button>
                )
              }
            />
          )}

          {hasGeolocation() && (
            <Section
              icon={<MapPin />}
              title="Location"
              description={
                location.error ??
                (location.state === "granted"
                  ? "Allowed. Jyo uses it to show food near you."
                  : location.state === "denied"
                    ? "Blocked for Jyo in this browser. Open the site settings next to the address bar, allow Location, then reload."
                    : "Jyo uses it to show food near you.")
              }
              action={
                location.state !== "granted" &&
                location.state !== "denied" && (
                  <Button size="sm" loading={location.asking} loadingLabel="Asking…" onClick={location.ask}>
                    Allow
                  </Button>
                )
              }
            />
          )}

          <Section icon={<SunMoon className="size-6!" />} title="Appearance" action={<ThemeToggle className="bg-canvas" />} />

          <Section icon={<CircleQuestionMark />} title="Help & support">
            {/* Full-width rows, each a 46px target, rather than an inline row that wraps. */}
            <ul className="-my-2 pl-8">
              {HELP_LINKS.map(({ label, icon: Icon, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg py-3 text-[15px] font-medium transition-colors hover:text-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
                  >
                    <Icon className="size-[18px] shrink-0 text-leaf" aria-hidden="true" />
                    {label}
                    {/* Each opens outside the app. */}
                    <ArrowUpRight className="ml-auto size-4 text-fg-subtle" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            icon={<UserRound />}
            title="Account"
            // On a tall screen it rests at the bottom edge, with the leaving
            // actions apart from the everyday settings above.
            className="mt-auto"
            // One line: the address shortens with an ellipsis rather than wrapping.
            description={
              <span className="flex gap-1.5">
                <span className="shrink-0">Logged in as</span>
                <span className="min-w-0 truncate font-semibold text-fg" title={email ?? undefined}>
                  {email}
                </span>
              </span>
            }
          >
            {/* Side by side, log out first: the everyday action on the
                left, deleting a deliberate reach to the right. Red only for
                deleting [23 Color]; it opens a confirmation that asks for the
                password, so it can't remove anything by itself [24 Feedback]. */}
            <div className="grid gap-3">
              {isAdmin && (
                <Button to="/admin" variant="secondary" size="lg" iconLeft={<ShieldCheck className="size-4" aria-hidden="true" />}>
                  Open admin portal
                </Button>
              )}
              <div className="grid grid-cols-2 gap-3">
                <LogoutButton className="w-full" />
                <Button
                  variant="dangerSolid"
                  size="lg"
                  className="w-full px-3"
                  onClick={onDeleteAccount}
                  iconLeft={<Trash2 className="size-4" aria-hidden="true" />}
                >
                  Delete account
                </Button>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </dialog>
  );
}
