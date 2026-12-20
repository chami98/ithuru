import { ProgressBar } from "@/components/progress-bar";
import { formatMoney } from "@/domain/money";

/** A picture of the Home screen made from the app's own parts. All figures are made up. */
const rs = (rupees: number) => formatMoney({ minor: BigInt(rupees) * 100n, currency: "LKR" });

const ACCOUNTS = [
  ["Cash in hand", 12_450],
  ["Everyday bank", 148_300],
  ["Savings", 325_000],
] as const;
const TOTAL = ACCOUNTS.reduce((sum, [, amount]) => sum + amount, 0);

const BUDGETS = [
  { name: "Groceries", used: 58 },
  { name: "Transport", used: 36 },
];

export function HomePreview() {
  return (
    <figure className="grid gap-3">
      <div className="bg-card grid gap-5 rounded-xl border p-5 shadow-lg md:p-6">
        <div className="grid gap-1">
          <p className="text-muted-foreground text-sm font-medium">Total available balance</p>
          <p className="font-display amount text-h1 sm:text-display">{rs(TOTAL)}</p>
          <p className="text-muted-foreground text-sm">Across {ACCOUNTS.length} accounts.</p>
        </div>
        <ul className="divide-y text-sm">
          {ACCOUNTS.map(([name, amount]) => (
            <li key={name} className="flex justify-between gap-3 py-2">
              <span>{name}</span>
              <span className="amount">{rs(amount)}</span>
            </li>
          ))}
        </ul>
        <div className="bg-surface-2 grid gap-3 rounded-lg p-4">
          <p className="text-sm font-medium">Budget pace</p>
          {BUDGETS.map((budget) => (
            <div key={budget.name} className="grid gap-1.5 text-sm">
              <p className="flex justify-between gap-3">
                <span>{budget.name}</span>
                <span className="text-muted-foreground">{budget.used}% used</span>
              </p>
              <ProgressBar percent={budget.used} marker={65} label={`${budget.name}: ${budget.used}% used`} />
            </div>
          ))}
        </div>
        <p className="flex flex-wrap justify-between gap-2 text-sm">
          <span>
            <span className="text-muted-foreground">Next bill: </span>Electricity
          </span>
          <span className="amount">{rs(6_200)}</span>
        </p>
      </div>
      <figcaption className="text-muted-foreground text-center text-sm">The Home screen, with example data.</figcaption>
    </figure>
  );
}
