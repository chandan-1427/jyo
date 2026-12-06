import type { SVGProps } from "react";

// Demo mode's own icon: a bowl of food with a play button over it, "try Jyo
// with sample food". Drawn on the same 24px grid, 2px round stroke and
// currentColor as the Lucide icons beside it, so it takes their sizes
// (size-4, size-[18px]) and colours without special handling. Decorative:
// the words next to it say what it is.
export function DemoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* The bowl: a rim, a rounded body and a foot. */}
      <path d="M3 12h18" />
      <path d="M4.5 12a7.5 7.5 0 0 0 15 0" />
      <path d="M9 21h6" />
      {/* The play triangle, resting above the rim. */}
      <path d="M10.25 3.25 14.5 6l-4.25 2.75z" />
    </svg>
  );
}
