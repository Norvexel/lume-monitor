export function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function medianValue(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/**
 * Compute an odd neighbor window covering roughly 7 minutes of samples,
 * bounded to [3, 15] so sparse series still have neighbors and dense ones stay fast.
 */
export function despikeWindow(points: { x: number }[]): number {
  let step = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const diff = points[i].x - points[i - 1].x;
    if (diff > 0 && diff < step) step = diff;
  }
  if (!Number.isFinite(step)) return 7;
  return Math.min(15, Math.max(3, Math.round(420 / step) | 1));
}

/**
 * Hampel filter (3-sigma MAD with 1 ms floor, step-edge guard, and sustained-rise
 * protection). Adapted from monitor-probe/monitor-theme-default (MIT License).
 * Replaces isolated latency spikes with the local median while leaving real
 * sustained congestion and route-change steps intact.
 */
export function despike(values: (number | null)[], window = 7, sigmas = 3): (number | null)[] {
  const half = window >> 1;
  if (half < 1) return [...values];
  const reach = 2 * half;
  const side = (from: number, step: 1 | -1) => {
    const found: number[] = [];
    for (let k = 1; k <= reach && found.length < half; k += 1) {
      const value = values[from + k * step];
      if (value != null && Number.isFinite(value)) found.push(value);
    }
    return found;
  };
  const isSustainedRise = (from: number, v: number, mid: number) => {
    let count = 1;
    const ends = [-1, 1].map((step) => {
      let end = 0;
      for (let k = 1; k <= reach; k += 1) {
        const neighbor = values[from + k * step];
        if (neighbor == null || !Number.isFinite(neighbor)) continue;
        if (Math.abs(neighbor - v) >= Math.abs(neighbor - mid)) break;
        end = k;
        count += 1;
      }
      return end;
    });
    return count >= 3 && ends[0] + 1 + ends[1] > half;
  };
  return values.map((v, index) => {
    if (v == null || !Number.isFinite(v)) return v;
    const before = side(index, -1);
    const after = side(index, 1);
    const near = [...before, v, ...after];
    const mid = medianValue(near);
    if (mid == null) return v;
    const mad = Math.max(medianValue(near.map((sample) => Math.abs(sample - mid))) ?? 0, 1);
    let spike = Math.abs(v - mid) > sigmas * 1.4826 * mad;
    if (!spike && half >= 3 && before.length === half && after.length === half) {
      const a = medianValue(before)!;
      const b = medianValue(after)!;
      const stray = Math.max(
        ...before.map((sample) => Math.abs(sample - a)),
        ...after.map((sample) => Math.abs(sample - b)),
        1.4826,
      );
      spike = Math.min(Math.abs(v - a), Math.abs(v - b)) > sigmas * stray && v > a === v > b;
    }
    return spike && !isSustainedRise(index, v, mid) ? mid : v;
  });
}

// Binary-decade rungs for logarithmic network rate axes: 1, 10, 100 of each binary unit.
const LOG_RATE_UNITS = ["B/s", "KB/s", "MB/s", "GB/s", "TB/s"];
const LOG_RATE_FLOOR_INDEX = 3; // 1 KB/s
export const RATE_LOG_FLOOR = 1024;

function logRateRung(index: number): number {
  return 1024 ** Math.floor(index / 3) * 10 ** (index % 3);
}

export function formatLogRateTick(bps: number): string {
  let unitIndex = 0;
  let value = bps;
  while (value >= 1024 && unitIndex < LOG_RATE_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${Math.round(value)}${LOG_RATE_UNITS[unitIndex]}`;
}

/**
 * Logarithmic Y-axis scale for transfer rates starting at 1 KB/s (so agent
 * heartbeat background noise lies cleanly along the floor). Returns up to 6
 * evenly spaced decade rungs covering [minVal, maxVal].
 */
export function rateLogAxis(
  minVal: number,
  maxVal: number,
): { minY: number; maxY: number; ticks: number[] } {
  const high = Math.max(Number.isFinite(maxVal) ? maxVal : 0, RATE_LOG_FLOOR * 10);
  const low = Math.max(Number.isFinite(minVal) ? minVal : RATE_LOG_FLOOR, RATE_LOG_FLOOR);
  const maxIndex = LOG_RATE_UNITS.length * 3 - 1;
  let bottom = LOG_RATE_FLOOR_INDEX;
  while (bottom + 1 < maxIndex && logRateRung(bottom + 1) <= Math.min(low, high)) {
    bottom += 1;
  }
  let top = Math.max(bottom + 1, LOG_RATE_FLOOR_INDEX + 1);
  while (top < maxIndex && logRateRung(top) < high) {
    top += 1;
  }
  const step = Math.max(1, Math.ceil((top - bottom) / 5));
  const ticks: number[] = [];
  for (let index = top; index >= bottom; index -= step) {
    ticks.unshift(logRateRung(index));
  }
  if (ticks[0] !== logRateRung(bottom)) {
    ticks.unshift(logRateRung(bottom));
  }
  return { minY: ticks[0], maxY: ticks[ticks.length - 1], ticks };
}
