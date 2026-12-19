export function timezoneOptions(current: string): string[] {
  return [...new Set([current, "Asia/Colombo", ...Intl.supportedValuesOf("timeZone")])].sort();
}
