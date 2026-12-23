<script setup lang="ts">
import { computed } from "vue";
import type { RibbonCell } from "../domain/probes";
import { formatLoss, formatTime } from "../domain/format";

const props = defineProps<{
  cells: RibbonCell[];
  label: string;
  alert?: boolean;
}>();

interface Point {
  x: number;
  y: number;
  cell: RibbonCell;
}

const WIDTH = 100;
const HEIGHT = 16;

const geometry = computed(() => {
  const list = props.cells;
  if (!list.length)
    return { linePath: "", areaPath: "", points: [] as Point[], spikes: [] as Point[] };

  const count = list.length;
  const points: Point[] = list.map((cell, index) => {
    const x = count === 1 ? WIDTH / 2 : (index / (count - 1)) * WIDTH;
    const normalized = cell.state === "empty" ? 0.25 : cell.height;
    const y = HEIGHT - 2 - normalized * (HEIGHT - 4);
    return {
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      cell,
    };
  });

  const linePath = points.map((pt, index) => `${index === 0 ? "M" : "L"}${pt.x},${pt.y}`).join(" ");
  const areaPath = `${linePath} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`;
  const spikes = points.filter((pt) => pt.cell.state === "bad" || pt.cell.state === "warn");

  return { linePath, areaPath, points, spikes };
});

function cellTitle(cell: RibbonCell) {
  const time = formatTime(cell.start, true);
  if (cell.state === "empty") return `${props.label} · ${time} · 无采样`;
  if (cell.latency == null) return `${props.label} · ${time} · 无响应`;
  const loss = cell.loss ? ` · 丢包 ${formatLoss(cell.loss)}` : "";
  return `${props.label} · ${time} · ${Math.round(cell.latency)} ms${loss}`;
}
</script>

<template>
  <svg
    class="waveform-spark block h-[16px] w-full overflow-visible"
    :class="alert ? 'text-red-500' : 'text-green-500'"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    preserveAspectRatio="none"
    role="img"
    :aria-label="`${label} 过去 24 小时延迟波形`"
  >
    <path v-if="geometry.areaPath" :d="geometry.areaPath" fill="currentColor" fill-opacity="0.1" />
    <path
      v-if="geometry.linePath"
      :d="geometry.linePath"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linejoin="round"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
    />
    <circle
      v-for="(spike, idx) in geometry.spikes"
      :key="`spike-${idx}`"
      :cx="spike.x"
      :cy="spike.y"
      r="1.9"
      :class="spike.cell.state === 'bad' ? 'fill-red-500' : 'fill-orange-400'"
    >
      <title>{{ cellTitle(spike.cell) }}</title>
    </circle>
    <rect
      v-for="(pt, idx) in geometry.points"
      :key="`hit-${idx}`"
      :x="Math.max(0, pt.x - 2.2)"
      y="0"
      width="4.4"
      :height="HEIGHT"
      fill="transparent"
    >
      <title>{{ cellTitle(pt.cell) }}</title>
    </rect>
  </svg>
</template>
