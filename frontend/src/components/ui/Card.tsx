import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Every card has the same shape, so actions are always in the same place:
// an optional icon beside the title, a line of context under it, an
// optional action at the top right, content, and a footer row (status on
// the left, the card's action on the right) separated by a faint line. The
// body grows so footers sit on the card's bottom edge when the grid
// stretches a card. Fields inside sit on the page colour so they stand out
// from the card. Used by the profile and settings pages.
export function Card({
  title,
  description,
  icon,
  action,
  inlineAction,
  footer,
  footerClassName,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  // Keep the action in the title's row on a narrow screen, with the
  // description wrapping beside it, instead of dropping under the text.
  inlineAction?: boolean;
  footer?: ReactNode;
  // For a footer that only some screens need, so it doesn't leave an empty
  // ruled row on the others.
  footerClassName?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl bg-raised ring-1 ring-inset ring-fg/[0.06] [--field-bg:var(--color-canvas)]",
        className
      )}
    >
      <div className={cn("flex-1 p-6 sm:p-7", icon && "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4")}>
        {icon && <span className="mt-0.5 text-leaf [&>svg]:size-6" aria-hidden="true">{icon}</span>}
        <div>
          <div
            className={cn(
              "flex justify-between gap-x-4 gap-y-3",
              !inlineAction && "flex-wrap",
              description ? "items-start" : "items-center"
            )}
          >
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold">{title}</h2>
              {description && <p className="mt-1.5 leading-relaxed text-fg-muted">{description}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
          {children && <div className="mt-5">{children}</div>}
        </div>
      </div>
      {footer && (
        <div className={cn("mx-6 flex items-center justify-between gap-4 border-t border-fg/[0.06] py-5 sm:mx-7", footerClassName)}>
          {footer}
        </div>
      )}
    </section>
  );
}

