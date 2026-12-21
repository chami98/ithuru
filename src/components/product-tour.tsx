"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { endTour } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";

/** `target` matches a data-tour attribute. A step whose target is not on screen is left out. */
const STEPS = [
  { target: "balance", title: "Your total", text: "Everything in your cash, bank and savings accounts, added up." },
  { target: "add", title: "Add money in or out", text: "The main thing you’ll do. Type a line such as “450 lunch cash”. On a keyboard, press N." },
  { target: "/transactions", title: "Transactions", text: "Everything you’ve recorded. Search, filter and fix entries here." },
  { target: "/accounts", title: "Accounts", text: "Add cards, loans or more bank accounts, and check balances." },
  { target: "/budgets", title: "Budgets", text: "Set a limit for a category and watch your pace." },
  { target: "/settings", title: "Settings", text: "Change your currency and payday, or take this tour again." },
  { target: "/more", title: "More", text: "Accounts, goals, bills, reports and settings are here." },
];

const visible = (target: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].find((el) => el.getBoundingClientRect().width > 0);

type Box = { top: number; left: number; width: number; height: number };

export function ProductTour() {
  const [steps, setSteps] = useState<typeof STEPS>([]);
  const [at, setAt] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [done, setDone] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const step = steps[at];

  // Only the browser knows which menu is showing.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setSteps(STEPS.filter((s) => visible(s.target))));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!step || done) return;
    if (!dialog.current?.open) dialog.current?.showModal();
    const place = () => {
      const rect = visible(step.target)?.getBoundingClientRect();
      if (rect) setBox({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    };
    visible(step.target)?.scrollIntoView({ block: "nearest" });
    place();
    title.current?.focus();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [step, done]);

  if (!step || done) return null;

  const finish = () => {
    setDone(true);
    endTour().catch(() => toast.error("Could not save that. The tour may show again."));
  };
  const last = at === steps.length - 1;
  // The card goes on whichever side of the highlighted part has more room.
  const above = box ? box.top + box.height / 2 > window.innerHeight / 2 : false;
  const card = box
    ? {
        left: Math.max(12, Math.min(box.left, window.innerWidth - Math.min(352, window.innerWidth - 24) - 12)),
        ...(above ? { bottom: Math.max(12, window.innerHeight - box.top + 12) } : { top: Math.min(box.top + box.height + 12, window.innerHeight - 220) }),
      }
    : { left: 12, top: 12 };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      onCancel={finish}
      className="text-foreground fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent"
    >
      {box && (
        <div
          aria-hidden
          className="outline-primary pointer-events-none fixed rounded-lg outline-2 shadow-[0_0_0_200vmax_rgb(0_0_0/0.6)]"
          style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 }}
        />
      )}
      <div className="bg-card fixed grid w-[min(22rem,calc(100vw-1.5rem))] gap-3 rounded-xl border p-4 shadow-lg" style={card}>
        <p className="text-muted-foreground text-xs">
          {at + 1} of {steps.length}
        </p>
        <h2 ref={title} id="tour-title" tabIndex={-1} className="font-display text-h3 outline-none">
          {step.title}
        </h2>
        <p id="tour-text" className="text-sm">
          {step.text}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={finish}>
            Skip tour
          </Button>
          <span className="flex-1" />
          {at > 0 && (
            <Button variant="outline" size="sm" onClick={() => setAt(at - 1)}>
              Back
            </Button>
          )}
          <Button size="sm" onClick={() => (last ? finish() : setAt(at + 1))}>
            {last ? "Finish" : "Next"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
