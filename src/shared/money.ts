export function cents(amount: string): bigint {
  return BigInt(amount.replace(".", ""));
}
export function decimal(value: bigint): string {
  const sign = value < 0n ? "-" : "";
  const abs = value < 0n ? -value : value;
  return `${sign}${abs / 100n}.${(abs % 100n).toString().padStart(2, "0")}`;
}
export const positive = (value: bigint) => (value > 0n ? value : 0n);
