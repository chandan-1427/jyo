import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, Trash2, UtensilsCrossed } from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { useAuth } from "@/context/AuthContext";
import { useV2Theme } from "@/lib/theme";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { PickupPreview } from "@/components/home/PickupPreview";
import { Faq, type FaqEntry } from "@/components/home/Faq";
import { Rise } from "@/components/home/Rise";
import { INTRO_HOLD_MS, LogoIntro } from "@/components/home/LogoIntro";
import { ApproveArt, CollectArt, PostArt, TiffinArt } from "@/components/home/Illustrations";
import {
  AlertVisual,
  ChooseVisual,
  NearbyVisual,
  PostVisual,
  PrivacyVisual,
  TimerVisual,
} from "@/components/home/FeatureVisuals";

// The page runs in the order a visitor decides in: what they get,
// what is wrong today, how Jyo fixes it, how it works, what
// they might still wonder, and the invitation.

const PROBLEMS = [
  {
    icon: <Trash2 />,
    title: "Good food gets thrown away",
    body: "After a function or pooja, there is too much to eat. Cooked food goes bad quickly, so it ends up in the bin.",
  },
  {
    icon: <UtensilsCrossed />,
    title: "Someone nearby would love it",
    body: "Students and families close to you would happily eat it. But you have no way to find each other.",
  },
  {
    icon: <ShieldAlert />,
    title: "Giving to strangers feels unsafe",
    body: "If you post in a group, you share your number and your address with whoever comes.",
  },
];

const FEATURES = [
  {
    title: "Post in a minute",
    benefit: "Add a photo, a note and a pickup time. People nearby see it while the food is fresh.",
    Visual: PostVisual,
  },
  {
    title: "Only people nearby",
    benefit: "Only people within 20 km of Tirupati bus stand can see it, so they can reach you fast.",
    Visual: NearbyVisual,
  },
  {
    title: "You choose who comes",
    benefit: "You see each person's name, selfie and arrival time. Say yes or no. You never need a reason.",
    Visual: ChooseVisual,
  },
  {
    title: "Your location stays private",
    benefit: "Only the person you say yes to can see where you live. It is hidden again after pickup.",
    Visual: PrivacyVisual,
  },
  {
    title: "15 minutes to answer",
    benefit: "No reply in 15 minutes? The request closes and your food is open to others again.",
    Visual: TimerVisual,
  },
  {
    title: "Know when someone asks",
    benefit: "Turn on notifications and get an alert the moment someone asks for your food.",
    Visual: AlertVisual,
  },
];

// Three steps, told as one evening.
const STEPS = [
  { title: "Post your food", body: "Anjali adds a photo, a note and a pickup time. She says 7 to 9 pm.", Art: PostArt },
  {
    title: "Choose who comes",
    body: "Akhil asks for it. Anjali sees his name and selfie and says yes. Now only Akhil can see her address.",
    Art: ApproveArt,
  },
  {
    title: "They pick it up",
    body: "Akhil collects the food. Anjali marks it collected, and her address is hidden again.",
    Art: CollectArt,
  },
];

const FAQS: FaqEntry[] = [
  {
    question: "Is Jyo really free?",
    answer: "Yes. There is no payment and no delivery. Someone nearby comes to pick up the food.",
  },
  {
    question: "Who can see where I live?",
    answer:
      "No one, until you say yes to a request. Then only that person can see it, and it is hidden again after pickup. Your phone number is shared only if you choose.",
  },
  {
    question: "What if nobody asks, or the person does not come?",
    answer:
      "If nobody asks, your post stays up until the pickup time ends. If you said yes and they do not come, tap “They didn't come”. Your food goes back to people nearby.",
  },
  {
    question: "What if I do not answer in time?",
    answer: "You have 15 minutes. After that the request closes by itself and your food is open to others again.",
  },
  {
    question: "What food can I share?",
    answer: (
      <>
        Food that was cooked or opened a few hours ago, kept covered, in a clean closed box. Please read the food
        safety rules in the{" "}
        <Link to="/terms" className="font-medium text-fg underline decoration-fg/20 underline-offset-4 hover:decoration-fg/50">
          Terms
        </Link>
        . Tell people if it is veg, egg or non-veg.
      </>
    ),
  },
  {
    question: "Is it only for Tirupati?",
    answer:
      "For now, yes. Jyo works within 20 km of Tirupati bus stand, so the person who asks is always close. From other places you can try the demo.",
  },
  {
    question: "What if the wrong person comes?",
    answer: "Do not give them the food. Tap “They didn't come” on your post, and your address is hidden again. You can also block or report anyone.",
  },
];

const FOOTER_LINKS = [
  { label: "Email", href: "https://mail.google.com/mail/?view=cm&to=jyofoodsharing@gmail.com&su=Jyo Support" },
  { label: "Instagram", href: "https://www.instagram.com/jyo_food_sharing" },
  { label: "GitHub", href: "https://github.com/chandan-1427/jyo" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

const INTRO_KEY = "jyo:home-intro";

// The hero's entrance is a first-impression flourish, so it plays once per
// session. Coming back to this page shows it instantly.
//
// While developing, open the page as /?intro to play it on every load, so it
// can be checked again and again without clearing session storage. The check
// is behind import.meta.env.DEV, so it is removed from production builds.
function useFirstVisit() {
  const [first] = useState(() => {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("intro")) return true;
    try {
      return sessionStorage.getItem(INTRO_KEY) === null;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      // Storage blocked (private mode): the intro just won't be suppressed.
    }
  }, []);
  return first;
}

const CARD = "rounded-2xl bg-raised p-6 ring-1 ring-inset ring-fg/[0.06] sm:p-7";

function Section({ children }: { children: ReactNode }) {
  return (
    <section>
      <div className={cn("mx-auto max-w-6xl px-4 sm:px-6", "py-14 sm:py-20")}>{children}</div>
    </section>
  );
}

// Two-tone heading: a dim line that names the topic, then a bright line that
// says the point. An optional short intro follows.
function SectionHeading({ dim, bright, children }: { dim: string; bright: string; children?: ReactNode }) {
  return (
    <Rise className="max-w-2xl">
      <h2 className="font-display text-3xl font-semibold leading-[1.15] sm:text-[2.5rem]">
        <span className="block text-fg-subtle">{dim}</span>
        <span className="block">{bright}</span>
      </h2>
      {children && <p className="mt-5 text-lg leading-relaxed text-fg-muted">{children}</p>}
    </Rise>
  );
}

function CallsToAction({ className }: { className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:flex sm:flex-row", className)}>
      <Button to="/register" size="lg">
        <span className="sm:hidden">Share food</span>
        <span className="hidden sm:inline">I have food to share</span>
      </Button>
      <Button to="/register" size="lg" variant="secondary">
        <span className="sm:hidden">Find food</span>
        <span className="hidden sm:inline">I'm looking for food</span>
      </Button>
    </div>
  );
}

// Only real numbers, and only once there are enough to be worth saying:
// "3 meals shared" would undersell it more than saying nothing.
const IMPACT_MIN_MEALS = 10;

function useImpact() {
  const { data } = useQuery<{ mealsShared: number; pickups: number }>({
    queryKey: ["stats", "impact"],
    queryFn: () => apiFetch("/stats/impact"),
    staleTime: 5 * 60_000,
  });
  return data && data.mealsShared >= IMPACT_MIN_MEALS ? data : null;
}

function ImpactLine() {
  const impact = useImpact();
  if (!impact) return null;
  return (
    <p className="mt-2 text-fg-muted tabular-nums">
      <span className="font-medium text-fg">{impact.mealsShared.toLocaleString("en-IN")} meals</span> shared in
      Tirupati so far.
    </p>
  );
}

export default function Home() {
  useV2Theme();
  const { user, loading } = useAuth();
  const firstVisit = useFirstVisit();
  const [introOver, setIntroOver] = useState(false);
  // The centred logo plays on a first visit, unless motion is reduced; the
  // hero's entrance then waits for it.
  const playIntro = firstVisit && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lead = playIntro ? INTRO_HOLD_MS : 0;

  if (loading) return null;
  if (user) return <Navigate to="/feed" replace />;

  const enter = (step: number): { className?: string; style?: CSSProperties } =>
    firstVisit
      ? { className: "motion-safe:animate-enter", style: { animationDelay: `${lead + step * 90}ms` } }
      : {};

  return (
    <div className="min-h-screen bg-canvas text-fg">
      {playIntro && !introOver && <LogoIntro onDone={() => setIntroOver(true)} />}
      <SiteHeader />

      <main>
        {/* 1. Hero: the result they want, without what they fear, a little
            proof, and a picture of it working. */}
        <section className="mx-auto grid max-w-6xl gap-14 px-4 pt-8 pb-10 sm:px-6 sm:pt-14 lg:grid-cols-12 lg:gap-10 lg:pb-16">
          <div className="lg:col-span-7 lg:pt-6">
            <h1
              lang="te"
              className={cn(
                "font-display text-[2.5rem] font-semibold leading-[1.2] sm:text-[3.5rem] lg:text-[3.75rem]",
                enter(0).className
              )}
              style={enter(0).style}
            >
              ఎక్కువ food ఉందా?{" "}
              <span className="text-fg-muted">దగ్గరలో ఉన్నవారితో పంచుకోండి.</span>
            </h1>

            <p
              className={cn("mt-6 font-display text-xl font-medium sm:text-2xl", enter(1).className)}
              style={enter(1).style}
            >
              Give your extra food to someone nearby, before it goes to waste.
            </p>
            <p
              className={cn("mt-3 max-w-[34rem] leading-relaxed text-fg-muted sm:text-lg", enter(2).className)}
              style={enter(2).style}
            >
              You see who is asking. You decide who comes. Nobody knows where you live until you say yes.
            </p>

            <div className={cn("mt-9", enter(3).className)} style={enter(3).style}>
              <CallsToAction />
              <p className="mt-5 text-base font-medium text-fg sm:text-lg">
                <span className="text-leaf">Free.</span> No payment. No delivery.
              </p>
              <ImpactLine />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="mx-auto max-w-md lg:mt-4">
              <PickupPreview animate={firstVisit} startAt={lead} />
            </div>
          </div>
        </section>

        {/* 2. The problem, and what it costs */}
        <Section>
          <SectionHeading dim="Cooking extra is easy." bright="Giving it away is not.">
            Most people would share their food if it were simple and safe.
          </SectionHeading>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {PROBLEMS.map(({ icon, title, body }, i) => (
              <Rise key={title} delay={i * 80} className="h-full">
              <div className={cn(CARD, "h-full")}>
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lifted text-fg-muted [&>svg]:size-5" aria-hidden="true">
                    {icon}
                  </span>
                  <h3 className="font-display text-lg font-semibold leading-snug">{title}</h3>
                </div>
                <p className="mt-2 leading-relaxed text-fg-muted">{body}</p>
              </div>
              </Rise>
            ))}
          </div>
          <Rise>
          <p className="mt-10 max-w-3xl font-display text-2xl leading-snug font-semibold sm:text-3xl">
            Each night this happens, food is wasted and a neighbour goes hungry.{" "}
            <span className="text-fg-subtle">And you are left with two bad choices: throw it away, or take a risk.</span>
          </p>
          </Rise>
        </Section>

        {/* 3. The solution: each feature, what it gives you, and a picture. */}
        <Section>
          <SectionHeading dim="Jyo makes sharing easy," bright="and keeps you safe.">
            Simple to use, with you in charge of every step.
          </SectionHeading>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, benefit, Visual }, i) => (
              <Rise key={title} delay={(i % 3) * 80} className="h-full">
              <div className={cn(CARD, "flex h-full flex-col")}>
                <Visual />
                <h3 className="mt-6 font-display text-lg font-semibold leading-snug">{title}</h3>
                <p className="mt-2 leading-relaxed text-fg-muted">{benefit}</p>
              </div>
              </Rise>
            ))}
          </div>
        </Section>

        {/* 4. How it works: three steps */}
        <Section>
          <SectionHeading dim="How it works." bright="Three steps, start to finish.">
            No delivery and no money. Someone nearby comes to your home to pick up the food.
          </SectionHeading>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ title, body, Art }, i) => (
              <li key={title}>
              <Rise delay={i * 100} className="h-full">
              <div className={cn(CARD, "h-full")}>
                <div className="flex items-center justify-between">
                  <Art className="size-14" />
                  <span className="font-display text-5xl font-semibold text-fg/[0.12] tabular-nums" aria-hidden="true">
                    {i + 1}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold leading-snug">
                  <span className="sr-only">Step {i + 1}: </span>
                  {title}
                </h3>
                <p className="mt-2 leading-relaxed text-fg-muted">{body}</p>
              </div>
              </Rise>
              </li>
            ))}
          </ol>
        </Section>

        {/* 5. FAQs */}
        <Section>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <SectionHeading dim="Questions?" bright="Here are the answers." />
              </div>
            </div>
            <div className="lg:col-span-8">
              <Rise delay={100}><Faq items={FAQS} /></Rise>
            </div>
          </div>
        </Section>

        {/* 6. Call to action */}
        <Section>
          <Rise className="text-center">
            <TiffinArt className="mx-auto mb-8 size-28 sm:size-32" />
            <h2 className="mx-auto max-w-3xl font-display text-3xl leading-[1.2] font-semibold sm:text-5xl">
              Turn tonight's extra food into someone's dinner.
            </h2>
            <p lang="te" className="mt-4 font-display text-xl font-medium text-fg-subtle sm:text-2xl">
              మీ దగ్గరలో ఎవరో ఆకలితో ఉన్నారు.
            </p>
            <CallsToAction className="mt-10 sm:justify-center" />
            <p className="mt-5 font-medium text-fg-muted">
              <span className="text-leaf">Free</span> to join, and you stay in control.
            </p>
          </Rise>
        </Section>
      </main>

      {/* Same full-width hairline as the sections above. */}
      <footer className="border-t border-fg/[0.06] text-sm">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <Logo className="font-display text-2xl text-fg [&>span]:text-leaf" />
              <p className="mt-2 text-fg-muted">Free food sharing in Tirupati.</p>
              <ThemeToggle className="mt-5" />
            </div>
            {/* h-8 matches the logo's line height, so on desktop the links sit
                on the logo's centre line rather than its top edge. */}
            <ul className="-mx-2 flex flex-wrap md:h-8 md:items-center">
              {FOOTER_LINKS.map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    target={href.startsWith("/") ? undefined : "_blank"}
                    rel={href.startsWith("/") ? undefined : "noopener noreferrer"}
                    className="inline-flex rounded-md px-2 py-2 font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 flex items-center justify-between gap-4 text-fg-subtle">
            <p>&copy; 2026 Jyo</p>
            <p>
              Built by{" "}
              <a
                href="https://portfolio-1-two-lovat.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm font-medium text-fg-muted underline decoration-fg/20 underline-offset-4 transition-colors hover:text-fg hover:decoration-fg/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
              >
                Chandan Dakka
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
