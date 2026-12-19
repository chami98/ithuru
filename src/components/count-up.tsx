"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { formatMoney } from "@/domain/money";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The figure runs up to its value once. The server sends the final number. */
export function CountUp({ minor, currency }: { minor: string; currency: string }) {
  const node = useRef<HTMLSpanElement>(null);
  const final = formatMoney({ minor: BigInt(minor), currency });

  useBeforePaint(() => {
    const el = node.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let began = 0;
    const show = (share: number) => {
      el.textContent = share >= 1 ? final : formatMoney({ minor: (BigInt(minor) * BigInt(Math.round(share * 1000))) / 1000n, currency });
    };
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / 600);
      show(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    show(0);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = final;
    };
  }, [minor, currency, final]);

  return <span ref={node}>{final}</span>;
}
