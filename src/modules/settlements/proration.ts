import { cents, decimal } from "../../shared/money.js";
const day = (value: string) =>
  BigInt(Math.floor(Date.parse(value + "T00:00:00Z") / 86400000));
export function proratedFee(
  segments: {
    price: string;
    startsOn: string;
    endsOn: string;
    enteredOn: string;
    exitedOn: string | null;
  }[],
  exitOn: string,
  cap: string,
): string {
  let total = 0n;
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;
    // The first segment accrues from the original cohort start, even if enrolled later.
    const start = i === 0 ? segment.startsOn : segment.enteredOn;
    const exit = segment.exitedOn ?? exitOn;
    const end = exit < segment.endsOn ? exit : segment.endsOn;
    const days = day(end) > day(start) ? day(end) - day(start) : 0n;
    const duration = day(segment.endsOn) - day(segment.startsOn);
    // Integer arithmetic implements nearest-cent, half-up rounding for each segment.
    total += (cents(segment.price) * days * 2n + duration) / (duration * 2n);
  }
  const max = cents(cap);
  return decimal(total > max ? max : total);
}
