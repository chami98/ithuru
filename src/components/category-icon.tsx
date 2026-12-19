import {
  ArrowLeftRight, Banknote, Briefcase, Bus, Car, Clapperboard, Coffee, Coins, Droplet, Fuel, Gift, GraduationCap, HeartPulse,
  House, KeyRound, Percent, Pill, Receipt, Repeat, Sandwich, Scale, Shirt, ShoppingBag, ShoppingBasket, Smartphone, Tag,
  Utensils, UtensilsCrossed, Wifi, Zap, type LucideIcon,
} from "lucide-react";

/** Categories carry no icon of their own, so the default names get one and the rest share a tag. */
const BY_NAME: Record<string, LucideIcon> = {
  Food: Utensils, Groceries: ShoppingBasket, Lunch: Sandwich, "Dining out": UtensilsCrossed, Coffee,
  Transport: Bus, Fuel, "Bus & train": Bus, "Ride hailing": Car,
  Home: House, Rent: KeyRound, Electricity: Zap, Water: Droplet, Internet: Wifi, Phone: Smartphone,
  Health: HeartPulse, Medicine: Pill, Shopping: ShoppingBag, Clothes: Shirt,
  Entertainment: Clapperboard, Subscriptions: Repeat, Education: GraduationCap,
  "Gifts & donations": Gift, "Fees & charges": Receipt,
  Salary: Banknote, Freelance: Briefcase, Interest: Percent, "Other income": Coins,
};

export function CategoryIcon({ name, kind }: { name: string | null; kind: string }) {
  const Icon =
    kind === "transfer" ? ArrowLeftRight : kind === "opening" || kind === "adjustment" ? Scale : ((name && BY_NAME[name]) || Tag);
  return (
    <span aria-hidden className="bg-surface-2 text-muted-foreground grid size-9 shrink-0 place-items-center rounded-full">
      <Icon className="size-4" />
    </span>
  );
}
