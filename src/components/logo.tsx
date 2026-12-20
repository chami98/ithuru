import { LOGO_BOX, MARK_BOX, MARK_PATH, WORD_PATH } from "@/lib/logo";
import { cn } from "@/lib/utils";

/** Takes the text colour, so it works on light and dark. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label="Ithuru" viewBox={LOGO_BOX.join(" ")} fill="currentColor" className={cn("text-primary h-8 w-auto shrink-0", className)}>
      <path d={MARK_PATH + WORD_PATH} />
    </svg>
  );
}

/** The three shapes alone, where the name does not fit. Decorative: name it on the outside. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox={MARK_BOX.join(" ")} fill="currentColor" className={cn("text-primary h-7 w-auto shrink-0", className)}>
      <path d={MARK_PATH} />
    </svg>
  );
}
