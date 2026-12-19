import { Input } from "@/components/ui/input";
import { currencySymbol } from "@/domain/money";
import { cn } from "@/lib/utils";

/** An amount with its currency in front, and a number pad on phones. */
export function MoneyInput({ currency, className, ...props }: React.ComponentProps<typeof Input> & { currency?: string }) {
  return (
    <div className="relative">
      {currency && (
        <span aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
          {currencySymbol(currency)}
        </span>
      )}
      <Input inputMode="decimal" autoComplete="off" className={cn("amount", currency && "pl-11", className)} {...props} />
    </div>
  );
}
