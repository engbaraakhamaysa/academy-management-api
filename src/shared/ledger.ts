export function safeMovement<T extends { requestHash: string }>(row: T) {
  const { requestHash: _hash, ...safe } = row;
  return safe;
}
