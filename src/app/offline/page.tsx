import { OfflineEntry } from "@/components/offline-entry";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl">You are offline</h1>
        <p className="text-muted-foreground">New entries are kept on this device and sent when you reconnect.</p>
      </div>
      <OfflineEntry />
    </main>
  );
}
