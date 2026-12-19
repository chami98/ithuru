import { formatMoney } from "@/domain/money";
import { cn } from "@/lib/utils";

export function Amount({ minor, currency, className }: { minor: bigint; currency: string; className?: string }) {
  return <span className={cn("amount whitespace-nowrap", className)}>{formatMoney({ minor, currency })}</span>;
}
