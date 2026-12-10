<script setup lang="ts">
import { computed } from "vue";
import type { HistorySnapshot, NodeSnapshot, Probe } from "../types";
import {
  aggregateMetricEnergy,
  displayProbeLabel,
  shortProbeLabel,
  ribbonCells,
  windowLoss,
  type RibbonCell,
} from "../domain/probes";
import { formatLoss, formatTime } from "../domain/format";

const props = defineProps<{
  node: NodeSnapshot;
  probe: Probe;
  history: HistorySnapshot | null;
  now: number;
}>();

const lossBuckets = computed(() =>
  aggregateMetricEnergy(props.node.id, props.probe, "loss", props.history, props.now),
);
const cells = computed(() =>
  ribbonCells(
    aggregateMetricEnergy(props.node.id, props.probe, "latency", props.history, props.now),
    lossBuckets.value,
  ),
);

const latency = computed(() =>
  props.probe.success && props.probe.duration_ms != null
    ? Math.round(props.probe.duration_ms)
    : null,
);

const loss = computed(() => windowLoss(lossBuckets.value));
const currentLoss = computed(() =>
  props.probe.packet_loss_percent != null && props.probe.packet_loss_percent > 0
    ? props.probe.packet_loss_percent
    : null,
);
const displayLossValue = computed(() => currentLoss.value ?? loss.value);

function cellTitle(cell: RibbonCell) {
  const time = formatTime(cell.start, true);
  if (cell.state === "empty") return `${time} · 无采样`;
  if (cell.latency == null) return `${time} · 无响应`;
  const cellLoss = cell.loss ? ` · 丢包 ${formatLoss(cell.loss)}` : "";
  return `${time} · ${Math.round(cell.latency)} ms${cellLoss}`;
}

const cellClass: Record<RibbonCell["state"], string> = {
  normal: "bg-brand",
  warn: "bg-status-warn",
  bad: "bg-status-bad",
  empty: "bg-muted-foreground/20",
};
</script>

<template>
  <div class="probe-row col-span-full grid h-[24px] grid-cols-subgrid items-center">
    <span
      class="probe-name truncate text-[12.5px] text-muted-foreground"
      :title="displayProbeLabel(probe)"
    >
      {{ shortProbeLabel(probe) }}
    </span>
    <div
      class="flex h-full items-end justify-between gap-[2px] rounded-[5px] bg-well px-[3px] py-[2px]"
      data-metric="latency"
      :aria-label="`${displayProbeLabel(probe)} 过去 24 小时`"
    >
      <i
        v-for="(cell, idx) in cells"
        :key="cell.start || idx"
        class="energy-cell block min-w-0.5 flex-1 rounded-[2px]"
        :class="cellClass[cell.state]"
        :style="{ height: `${Math.round(cell.height * 100)}%` }"
        :data-tone="cell.state"
        :title="cellTitle(cell)"
      ></i>
    </div>
    <span
      class="text-right text-[13px] font-semibold tabular-nums leading-none"
      data-value="latency"
    >
      {{ latency ?? "—" }}<small class="ml-0.5 text-[11px] font-normal text-faint">ms</small>
    </span>
    <span
      class="text-right text-[12px] tabular-nums leading-none"
      :class="
        displayLossValue != null && displayLossValue >= 1
          ? 'font-semibold text-status-bad'
          : 'text-faint'
      "
      data-value="loss"
      :title="`过去 24 小时丢包率`"
    >
      {{ displayLossValue == null ? "—" : formatLoss(displayLossValue) }}
    </span>
  </div>
</template>
