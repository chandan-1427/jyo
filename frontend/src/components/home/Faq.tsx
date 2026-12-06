import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/ui/Reveal";

export type FaqEntry = { question: string; answer: ReactNode };

// Questions that open and close, each answer sliding in with the shared
// Reveal. Several can be open at once: people compare answers. The whole
// question row is the button, a full-width target, and the chevron turns to
// show the state rather than the state being colour alone.
export function Faq({ items }: { items: FaqEntry[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();

  return (
    <ul className="divide-y divide-fg/[0.08] overflow-hidden rounded-2xl bg-raised ring-1 ring-inset ring-fg/[0.06]">
      {items.map(({ question, answer }, i) => {
        const isOpen = open === i;
        return (
          <li key={question}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${id}-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-display text-base font-medium transition-colors hover:bg-fg/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-leaf sm:px-6 sm:text-lg"
              >
                {question}
                <ChevronDown
                  className={cn("size-5 shrink-0 text-fg-subtle transition-transform duration-300 ease-(--ease-settle) motion-reduce:transition-none", isOpen && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div id={`${id}-${i}`} role="region" aria-label={question}>
              <Reveal show={isOpen} gap="pb-5">
                <div className="px-5 leading-relaxed text-fg-muted sm:px-6">{answer}</div>
              </Reveal>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
