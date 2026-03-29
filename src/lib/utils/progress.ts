export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampPercentInt(percent: number): number {
  return Math.round(clampNumber(percent, 0, 100));
}

export function ratioToPercentInt(ratio: number): number {
  return Math.round(clampNumber(ratio, 0, 1) * 100);
}

export function formatPercentLabel(percent: number): string {
  return `${clampPercentInt(percent)}%`;
}
