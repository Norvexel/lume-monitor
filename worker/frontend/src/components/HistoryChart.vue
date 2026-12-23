<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import type { ChartPoint, ChartSeries, Theme } from "../types";
import {
  despike,
  despikeWindow,
  finite,
  formatLogRateTick,
  medianValue,
  RATE_LOG_FLOOR,
  rateLogAxis,
} from "../charts/series";
import { formatAxisTime, formatLoss, formatRate, formatTime } from "../domain/format";

// 延迟（ms）、丢包率（%）和速率（B/s）共用同一种折线图
const props = defineProps<{
  id: string;
  emptyId: string;
  emptyText: string;
  series: ChartSeries[];
  kind: "latency" | "loss" | "rate";
  hours: number;
  theme: Theme;
  /** 画在横轴下方、与曲线共用时间轴的丢包时段（每条线路一行） */
  bands?: ChartSeries[];
  /** 仅延迟曲线生效：启用 Hampel 削峰滤波，抹平孤立毛刺 */
  despike?: boolean;
}>();

const usable = computed(() =>
  props.series.filter((series) => series.points.some((point) => finite(point.y))),
);
// 丢包时段单独判断：线路完全不通时没有任何延迟样本，但丢包时段仍要画出来
const usableBands = computed(() =>
  (props.bands ?? []).filter((band) => band.points.some((point) => finite(point.y))),
);
const hasData = computed(() => usable.value.length > 0 || usableBands.value.length > 0);

// 按容器实际宽度绘制、高度固定，避免手机上整张图等比缩小到无法阅读
const root = ref<HTMLElement | null>(null);
const width = ref(800);
// 曲线区固定 240px；有丢包时段时在下方追加标题行与每条线路一行
const plotHeight = 240;
const BAND_ROW = 14;
const bandsTop = plotHeight + 22;
const height = computed(() =>
  props.bands?.length ? bandsTop + props.bands.length * BAND_ROW + 4 : plotHeight,
);
// 窄屏（手机）下收窄右侧留白
const compact = computed(() => width.value < 640);
let resizeObserver: ResizeObserver | undefined;
// 触屏点按图表以外的地方时收起提示
function dismissOutside(event: PointerEvent) {
  if (root.value && !root.value.contains(event.target as Node)) hoveredX.value = null;
}
onMounted(() => {
  document.addEventListener("pointerdown", dismissOutside, true);
  if (!root.value) return;
  resizeObserver = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width > 0) width.value = Math.round(entry.contentRect.width);
  });
  resizeObserver.observe(root.value);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", dismissOutside, true);
  resizeObserver?.disconnect();
});

// 时间戳单位为秒
const xRange = computed(() => {
  let minX = Infinity,
    maxX = -Infinity;
  for (const s of [...usable.value, ...usableBands.value])
    for (const p of s.points)
      if (finite(p.x)) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
      }
  if (!isFinite(minX) || !isFinite(maxX) || minX === maxX) {
    maxX = Date.now() / 1000;
    minX = maxX - props.hours * 3600;
  }
  return { minX, maxX };
});

// 每个绘制点至少占 MIN_POINT_SPACING 像素：延迟按时间槽取中位数并记录 [lo, hi] 波动带，
// 速率与丢包按时间槽取平均。悬停提示读取的也是合并后的点，与曲线一致。
const MIN_POINT_SPACING = 4;
function mergePoints(points: ChartPoint[]): ChartPoint[] {
  const { minX, maxX } = xRange.value;
  const slots = Math.max(2, Math.floor((width.value - 64) / MIN_POINT_SPACING));
  if (points.length <= slots) return points;
  const slotSeconds = (maxX - minX) / slots;
  const merged: ChartPoint[] = [];
  let slot = -1,
    sumX = 0,
    sumY = 0,
    count = 0,
    minLo = Infinity,
    maxHi = -Infinity,
    ys: number[] = [],
    missing = false;
  const flush = () => {
    if (count) {
      if (props.kind === "latency") {
        const y = medianValue(ys);
        merged.push({
          x: sumX / count,
          y,
          ...(Number.isFinite(minLo) && Number.isFinite(maxHi) && maxHi > minLo
            ? { lo: minLo, hi: maxHi }
            : {}),
        });
      } else {
        merged.push({ x: sumX / count, y: sumY / count });
      }
    } else if (missing) {
      merged.push({ x: minX + (slot + 0.5) * slotSeconds, y: null });
    }
  };
  for (const p of points) {
    if (!finite(p.x)) continue;
    const index = Math.min(slots - 1, Math.floor((p.x - minX) / slotSeconds));
    if (index !== slot) {
      flush();
      slot = index;
      sumX = sumY = count = 0;
      minLo = Infinity;
      maxHi = -Infinity;
      ys = [];
      missing = false;
    }
    if (finite(p.y)) {
      sumX += p.x;
      sumY += p.y;
      count += 1;
      if (props.kind === "latency") {
        ys.push(p.y);
        const pointLo = finite(p.lo) ? p.lo : p.y;
        const pointHi = finite(p.hi) ? p.hi : p.y;
        minLo = Math.min(minLo, pointLo);
        maxHi = Math.max(maxHi, pointHi);
      }
    } else missing = true;
  }
  flush();
  return merged;
}

// 相邻两点间隔超过常规间隔的 1.5 倍（或任一点缺值）即视为缺失，曲线在此断开
function gapSeconds(points: ChartPoint[]): number {
  const steps: number[] = [];
  for (let i = 1; i < points.length; i++) steps.push(points[i].x - points[i - 1].x);
  steps.sort((a, b) => a - b);
  return (steps[Math.floor(steps.length / 2)] ?? Infinity) * 1.5;
}

function applyDespike(points: ChartPoint[]): ChartPoint[] {
  const win = despikeWindow(points);
  const smoothY = despike(
    points.map((p) => p.y),
    win,
  );
  const smoothLo = despike(
    points.map((p) => (finite(p.lo) ? p.lo : p.y)),
    win,
  );
  const smoothHi = despike(
    points.map((p) => (finite(p.hi) ? p.hi : p.y)),
    win,
  );
  return points.map((p, index) => {
    const y = smoothY[index];
    if (!finite(y)) return p;
    const hasBand = finite(p.lo) && finite(p.hi) && p.hi > p.lo;
    if (!hasBand) return { ...p, y };
    const lo = finite(smoothLo[index]) ? Math.min(smoothLo[index], y) : y;
    const hi = finite(smoothHi[index]) ? Math.max(smoothHi[index], y) : y;
    return { ...p, y, ...(hi > lo ? { lo, hi } : { lo: null, hi: null }) };
  });
}

const displayed = computed(() =>
  usable.value.map((s) => {
    const merged = mergePoints(s.points);
    const points = props.kind === "latency" && props.despike ? applyDespike(merged) : merged;
    return { ...s, points, gap: gapSeconds(points) };
  }),
);

// 单选一条延迟线路时显示 SmokePing 风格的 [lo, hi] 波动阴影带；多线叠加会混成雾状
const showJitterBand = computed(() => props.kind === "latency" && displayed.value.length === 1);

// 数据本身的纵向范围（含留白），最终坐标轴再按整数刻度向外取整
const dataBounds = computed(() => {
  const { minX, maxX } = xRange.value;
  let minY = Infinity,
    maxY = -Infinity;
  for (const s of displayed.value)
    for (const p of s.points)
      if (finite(p.y)) {
        if (props.kind === "rate") {
          if (p.y > 0) minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        } else {
          const lo = showJitterBand.value && finite(p.lo) ? p.lo : p.y;
          const hi = showJitterBand.value && finite(p.hi) ? p.hi : p.y;
          minY = Math.min(minY, p.y, lo);
          maxY = Math.max(maxY, p.y, hi);
        }
      }
  if (props.kind === "rate") {
    return {
      minX,
      maxX,
      minY: Number.isFinite(minY) ? minY : RATE_LOG_FLOOR,
      maxY: Number.isFinite(maxY) ? maxY : RATE_LOG_FLOOR * 10,
    };
  }
  if (!isFinite(maxY)) return { minX, maxX, minY: 0, maxY: 10 };
  // 丢包率从 0 起画，至少显示到 5%，最多 100%
  if (props.kind === "loss")
    return { minX, maxX, minY: 0, maxY: Math.min(100, Math.max(5, maxY * 1.15)) };
  // 其余纵轴按数据范围自适应（上下各留 15%），不强制从 0 开始，避免数值接近的曲线挤成一团；
  // 延迟纵轴至少跨最大值的一半，1–2 ms 的抖动不会被放大成锯齿
  if (props.kind === "latency" && maxY - minY < maxY * 0.5) {
    const middle = (maxY + minY) / 2;
    minY = Math.max(0, middle - maxY * 0.25);
    maxY = minY + maxY * 0.5;
  }
  const span = maxY - minY || Math.max(1, maxY * 0.1);
  return {
    minX,
    maxX,
    minY: Math.max(0, minY - span * 0.15),
    maxY: maxY + span * 0.15,
  };
});

// 纵轴刻度带单位（ms / % / KB/s…）；速率使用 1KB/s 起步的对数坐标轴
const logRate = computed(() =>
  props.kind === "rate" ? rateLogAxis(dataBounds.value.minY, dataBounds.value.maxY) : null,
);
const axisUnit = computed(() => (props.kind === "latency" ? "ms" : "%"));

// 刻度只取整数：间距取 1、2、2.5、5×10ⁿ 中最接近四等分的值（至少 1 个单位），
// 上下边界向外取整到刻度上；带小数的精确数值见悬停 / 点按提示
const tickValues = computed(() => {
  if (logRate.value) return logRate.value.ticks;
  const minY = dataBounds.value.minY;
  const maxY = dataBounds.value.maxY;
  const rough = Math.max(1, (maxY - minY) / 4);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  // 2.5 只在 ≥ 10 的量级使用（25、250…），保证刻度仍是整数
  const factors = magnitude >= 10 ? [1, 2, 2.5, 5] : [1, 2, 5];
  const step = magnitude * (factors.find((n) => n * magnitude >= rough) ?? 10);
  const first = Math.floor(minY / step) * step;
  const last = Math.max(first + step, Math.ceil(maxY / step) * step);
  const ticks: number[] = [];
  for (let tick = first; tick <= last; tick += step) ticks.push(tick);
  return ticks;
});
const bounds = computed(() => {
  const ticks = tickValues.value;
  return { ...dataBounds.value, minY: ticks[0], maxY: ticks[ticks.length - 1] };
});
function tickLabel(val: number) {
  if (props.kind === "rate") return formatLogRateTick(val);
  return `${Math.round(val)}${axisUnit.value}`;
}
// 12px 无衬线字体（兼容 Windows / macOS / Linux DejaVu Sans）下各字符的近似宽度；
// SVG 文字不会换行，纵轴宽度按最长刻度加 3px 安全裕量估算，避免跨平台字宽差异导致左边缘裁切
const GLYPH_WIDTH: Record<string, number> = { m: 11.5, M: 11, "%": 11.5, "/": 5.5, s: 7 };
function labelWidth(label: string) {
  let total = 3;
  for (const char of label)
    total += GLYPH_WIDTH[char] ?? (/[0-9.]/.test(char) ? 8 : /[A-Z]/.test(char) ? 9 : 7.5);
  return total;
}
const padding = computed(() => {
  const longest = Math.max(...tickValues.value.map((val) => labelWidth(tickLabel(val))));
  return {
    top: 16,
    right: compact.value ? 8 : 16,
    bottom: 28,
    left: Math.max(24, Math.ceil(longest) + 8),
  };
});

function getX(val: number) {
  const { minX, maxX } = bounds.value;
  return (
    padding.value.left +
    ((val - minX) / (maxX - minX)) * (width.value - padding.value.left - padding.value.right)
  );
}

function getY(val: number) {
  const { minY, maxY } = bounds.value;
  const innerHeight = plotHeight - padding.value.top - padding.value.bottom;
  if (props.kind === "rate") {
    const floorY = Math.max(RATE_LOG_FLOOR, minY);
    const ceilY = Math.max(floorY * 10, maxY);
    const logMin = Math.log10(floorY);
    const logMax = Math.log10(ceilY);
    const clamped = Math.max(floorY, val);
    const ratio = (Math.log10(clamped) - logMin) / (logMax - logMin || 1);
    return plotHeight - padding.value.bottom - ratio * innerHeight;
  }
  return plotHeight - padding.value.bottom - ((val - minY) / (maxY - minY)) * innerHeight;
}

// 单调三次插值（Fritsch–Butland，与 d3 / Recharts 的 monotone 同类）：曲线经过每个点时保留斜率，
// 不会在数据点处出现小平台，也不会越过相邻两点的取值范围，丢包率不会被画成负数
function monotonePath(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (n === 1) return `M ${xs[0]} ${ys[0]} L ${xs[0] + 1} ${ys[0]}`;
  const slopes = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i] || 1));
  const tangents = xs.map((_x, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];
    const [a, b] = [slopes[i - 1], slopes[i]];
    if (a * b <= 0) return 0;
    const [h0, h1] = [xs[i] - xs[i - 1], xs[i + 1] - xs[i]];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  });
  let path = `M ${xs[0]} ${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const third = (xs[i + 1] - xs[i]) / 3;
    path += ` C ${xs[i] + third} ${ys[i] + tangents[i] * third}, ${xs[i + 1] - third} ${ys[i + 1] - tangents[i + 1] * third}, ${xs[i + 1]} ${ys[i + 1]}`;
  }
  return path;
}

function generateSmoothPath(
  points: ChartPoint[],
  gap: number,
): { linePath: string; areaPath: string; jitterBandPath: string } {
  const runs: ChartPoint[][] = [];
  let run: ChartPoint[] = [];
  for (const p of points) {
    const previous = run[run.length - 1];
    if (!finite(p.x) || !finite(p.y) || (previous && p.x - previous.x > gap)) {
      if (run.length) runs.push(run);
      run = finite(p.x) && finite(p.y) ? [p] : [];
    } else run.push(p);
  }
  if (run.length) runs.push(run);

  const baseLineY = plotHeight - padding.value.bottom;
  let linePath = "",
    areaPath = "",
    jitterBandPath = "";
  for (const segment of runs) {
    const xs = segment.map((p) => getX(p.x));
    const ys = segment.map((p) => getY(p.y as number));
    const line = monotonePath(xs, ys);
    linePath += `${line} `;
    if (segment.length > 1) {
      areaPath += `${line} L ${xs[xs.length - 1]} ${baseLineY} L ${xs[0]} ${baseLineY} Z `;
      const hasJitter = segment.some((p) => finite(p.lo) && finite(p.hi) && p.hi > p.lo);
      if (hasJitter) {
        const upper = segment.map(
          (p, i) => `${xs[i]} ${getY(finite(p.hi) ? p.hi : (p.y as number))}`,
        );
        const lower = segment
          .map((p, i) => `${xs[i]} ${getY(finite(p.lo) ? p.lo : (p.y as number))}`)
          .reverse();
        jitterBandPath += `M ${upper[0]} ${upper
          .slice(1)
          .map((pt) => `L ${pt}`)
          .join(" ")} ${lower.map((pt) => `L ${pt}`).join(" ")} Z `;
      }
    }
  }
  return {
    linePath: linePath.trim(),
    areaPath: areaPath.trim(),
    jitterBandPath: jitterBandPath.trim(),
  };
}

const renderedSeries = computed(() =>
  displayed.value.map((s, idx) => ({
    ...s,
    gradientId: `grad-${props.id}-${idx}`,
    ...generateSmoothPath(s.points, s.gap),
  })),
);

// 丢包 ≥ 1% 的采样点各占半个采样间隔，相邻时段合并成一段
const bandRows = computed(() => {
  const { minX, maxX } = bounds.value;
  return (props.bands ?? []).map((band, index) => {
    const points = band.points.filter((p) => finite(p.x)).sort((a, b) => a.x - b.x);
    const steps = points
      .slice(1)
      .map((p, i) => p.x - points[i].x)
      .sort((a, b) => a - b);
    const half = (steps[Math.floor(steps.length / 2)] ?? 60) / 2;
    const segments: { x1: number; x2: number }[] = [];
    for (const p of points) {
      if (!finite(p.y) || p.y < 1) continue;
      const start = Math.max(minX, p.x - half);
      const end = Math.min(maxX, p.x + half);
      const last = segments[segments.length - 1];
      if (last && start <= last.x2) last.x2 = Math.max(last.x2, end);
      else segments.push({ x1: start, x2: end });
    }
    return {
      id: band.id,
      label: band.label,
      color: band.color,
      y: bandsTop + index * BAND_ROW + BAND_ROW / 2,
      segments: segments.map((seg) => ({
        x1: getX(seg.x1),
        x2: Math.max(getX(seg.x1) + 3, getX(seg.x2)),
      })),
    };
  });
});

const yTicks = computed(() =>
  tickValues.value.map((val) => ({ y: getY(val), label: tickLabel(val) })),
);

const xTicks = computed(() => {
  const { minX, maxX } = bounds.value;
  return [minX, minX + (maxX - minX) * 0.5, maxX].map((val) => ({
    x: getX(val),
    label: formatAxisTime(val, props.hours),
  }));
});

// 悬停 / 点按提示
const hoveredX = ref<number | null>(null);
const tooltip = ref<HTMLElement | null>(null);
const tooltipPos = ref({ left: 0, top: 0 });

async function onPointer(event: PointerEvent) {
  const svg = event.currentTarget as SVGSVGElement;
  const rect = svg.getBoundingClientRect();
  const relX = ((event.clientX - rect.left) / rect.width) * width.value;
  const { left, right } = padding.value;
  const clampedX = Math.max(left, Math.min(width.value - right, relX));
  const { minX, maxX } = bounds.value;
  hoveredX.value = minX + ((clampedX - left) / (width.value - left - right)) * (maxX - minX);
  const x = event.clientX - rect.left,
    y = event.clientY - rect.top;
  await nextTick();
  // 提示框始终保持在图表区域内
  const box = tooltip.value,
    host = root.value;
  if (!box || !host) return;
  const w = box.offsetWidth,
    h = box.offsetHeight;
  const preferred = x + 14 + w > host.clientWidth ? x - 14 - w : x + 14;
  tooltipPos.value = {
    left: Math.max(4, Math.min(host.clientWidth - w - 4, preferred)),
    top: Math.max(4, Math.min(host.clientHeight - h - 4, y - h / 2)),
  };
}

function onPointerLeave(event: PointerEvent) {
  // 触屏点按后保留提示，鼠标移出才隐藏
  if (event.pointerType === "mouse") hoveredX.value = null;
}

function formatValue(value: number) {
  if (props.kind === "latency") return `${value.toFixed(1)} ms`;
  return props.kind === "loss" ? formatLoss(value) : formatRate(value);
}

function closest(points: ChartPoint[] | undefined, target: number) {
  let best: ChartPoint | undefined;
  for (const p of points ?? [])
    if (!best || Math.abs(p.x - target) < Math.abs(best.x - target)) best = p;
  return best;
}

// 每条选中的线路一行：数值 + 有丢包时附上丢包率（取最接近的原始采样）
const activeTooltipData = computed(() => {
  if (hoveredX.value === null) return null;
  const target = hoveredX.value;
  const merged = new Map(displayed.value.map((s) => [s.id, s.points]));
  const bands = new Map((props.bands ?? []).map((band) => [band.id, band.points]));
  const rows = props.series
    .filter((s) => merged.has(s.id) || bands.get(s.id)?.some((point) => finite(point.y)))
    .map((s) => {
      const point = closest(merged.get(s.id), target);
      const loss = closest(bands.get(s.id), target);
      const base = point && finite(point.y) ? formatValue(point.y) : "—";
      const value =
        props.kind === "latency" &&
        point &&
        finite(point.y) &&
        finite(point.lo) &&
        finite(point.hi) &&
        point.hi > point.lo
          ? `${base} (${point.lo.toFixed(1)}–${point.hi.toFixed(1)})`
          : base;
      return {
        id: s.id,
        label: s.label,
        color: s.color,
        value:
          loss && finite(loss.y) && loss.y > 0 ? `${value} · 丢包 ${formatLoss(loss.y)}` : value,
      };
    });
  const reference = displayed.value[0]?.points ?? usableBands.value[0]?.points;
  const anchor = closest(reference, target)?.x ?? target;
  return { time: formatTime(anchor, true), rows };
});
</script>

<template>
  <div :id="id" ref="root" class="history-chart relative w-full overflow-hidden select-none">
    <div v-if="hasData" class="relative w-full">
      <svg
        class="block w-full touch-pan-y"
        :width="width"
        :height="height"
        :viewBox="`0 0 ${width} ${height}`"
        role="img"
        :aria-label="
          { latency: '延迟历史曲线', loss: '丢包率历史曲线', rate: '网络速率历史曲线' }[kind]
        "
        @pointermove="onPointer"
        @pointerdown="onPointer"
        @pointerleave="onPointerLeave"
      >
        <defs>
          <linearGradient
            v-for="s in renderedSeries"
            :id="s.gradientId"
            :key="s.gradientId"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" :stop-color="s.color" stop-opacity="0.2" />
            <stop offset="100%" :stop-color="s.color" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <!-- 水平虚线网格 -->
        <g class="stroke-border" stroke-dasharray="3 3">
          <line
            v-for="(tick, idx) in yTicks"
            :key="idx"
            :x1="padding.left"
            :y1="tick.y"
            :x2="width - padding.right"
            :y2="tick.y"
          />
        </g>

        <!-- Y 轴标签（带单位） -->
        <g class="y-axis fill-faint text-xs tabular-nums">
          <text
            v-for="(tick, idx) in yTicks"
            :key="idx"
            :x="padding.left - 8"
            :y="tick.y + 4"
            text-anchor="end"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- X 轴时间标签 -->
        <g class="x-axis fill-faint text-xs tabular-nums">
          <text
            v-for="(tick, idx) in xTicks"
            :key="idx"
            :x="tick.x"
            :y="plotHeight - 8"
            :text-anchor="idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- 单线路延迟波动带（SmokePing 风格 [lo, hi] 阴影） -->
        <g v-if="showJitterBand" class="band-layer">
          <template v-for="s in renderedSeries" :key="`band-${s.id}`">
            <path
              v-if="s.jitterBandPath"
              :d="s.jitterBandPath"
              :fill="s.color"
              fill-opacity="0.16"
            />
          </template>
        </g>

        <!-- 面积阴影与折线 -->
        <g class="line-layer">
          <g v-for="s in renderedSeries" :key="s.id">
            <!-- 多条曲线只画线（填充叠加会混色）；速率图保留淡填充 -->
            <path v-if="kind === 'rate'" :d="s.areaPath" :fill="`url(#${s.gradientId})`" />
            <path
              :d="s.linePath"
              fill="none"
              :stroke="s.color"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </g>
        </g>

        <!-- 丢包时段：标题 + 每条线路一行，颜色圆点对应上方曲线 -->
        <g v-if="bandRows.length" class="loss-bands">
          <text :x="padding.left" :y="bandsTop - 6" class="fill-faint text-[11px]">丢包时段</text>
          <g v-for="row in bandRows" :key="row.id" :data-band="row.id">
            <circle :cx="padding.left - 10" :cy="row.y" r="3" :fill="row.color" />
            <line
              :x1="padding.left"
              :x2="width - padding.right"
              :y1="row.y"
              :y2="row.y"
              class="stroke-track"
              stroke-width="4"
              stroke-linecap="round"
            />
            <line
              v-for="(seg, idx) in row.segments"
              :key="idx"
              :x1="seg.x1"
              :x2="seg.x2"
              :y1="row.y"
              :y2="row.y"
              class="stroke-status-bad"
              stroke-width="6"
              stroke-linecap="round"
            >
              <title>{{ row.label }} 出现丢包</title>
            </line>
          </g>
        </g>

        <!-- 悬停指示垂线 -->
        <line
          v-if="hoveredX !== null"
          :x1="getX(hoveredX)"
          :y1="padding.top"
          :x2="getX(hoveredX)"
          :y2="plotHeight - padding.bottom"
          class="stroke-foreground/60"
          stroke-width="1"
          stroke-dasharray="2 2"
        />
      </svg>

      <div
        v-if="activeTooltipData"
        ref="tooltip"
        class="plot-tooltip pointer-events-none absolute z-20 min-w-[160px] max-w-[min(320px,calc(100%-8px))] rounded-lg border bg-popover p-2 text-xs text-popover-foreground shadow-md"
        :style="{ left: `${tooltipPos.left}px`, top: `${tooltipPos.top}px` }"
        role="status"
      >
        <time
          class="mb-1.5 block border-b border-border pb-1 tabular-nums text-xs text-muted-foreground"
        >
          {{ activeTooltipData.time }}
        </time>
        <div class="space-y-1">
          <div
            v-for="row in activeTooltipData.rows"
            :key="row.id"
            class="plot-tooltip-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
          >
            <span class="flex min-w-0 items-center gap-1.5 font-medium">
              <span
                class="h-2 w-2 shrink-0 rounded-full"
                :style="{ backgroundColor: row.color }"
              ></span>
              <span class="truncate">{{ row.label }}</span>
            </span>
            <span class="tabular-nums font-semibold">{{ row.value }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 暂无数据空状态 -->
    <div
      v-else
      :id="emptyId"
      class="flex h-48 w-full flex-col items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground"
    >
      {{ emptyText }}
    </div>
  </div>
</template>
