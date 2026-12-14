/** First hourUtc:00:00.000Z strictly later than now + margin whose YYYY-MM-DD is not in takenDates (D-01, D-10). */
export function nextSlot(now: Date, takenDates: Set<string>, hourUtc = 23, marginMs = 15 * 60_000): Date {
  const earliest = now.getTime() + marginMs;
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc, 0, 0, 0));
  // Bounded scan: a slot always exists within takenDates.size + 3 days.
  for (let i = 0; i < takenDates.size + 3; i++) {
    if (d.getTime() > earliest && !takenDates.has(d.toISOString().slice(0, 10))) return d;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  throw new Error("no free slot found");
}
