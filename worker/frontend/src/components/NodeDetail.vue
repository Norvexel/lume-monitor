<script setup lang="ts">
import { computed, defineAsyncComponent } from "vue";
import type { ChartSeries, HistoryHours, HistorySnapshot, NodeSnapshot, Theme } from "../types";
import { formatRate, formatUptime } from "../domain/format";
import { trafficSummary } from "../domain/traffic";
import { nodeRegion } from "../domain/nodes";
import { cssColor } from "../charts/theme";
import ServiceList from "./ServiceList.vue";
import NetworkQuality from "./NetworkQuality.vue";
import NodeFacts from "./NodeFacts.vue";
import NodeEvents from "./NodeEvents.vue";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";

const HistoryChart = defineAsyncComponent(() => import("./HistoryChart.vue"));

const props = defineProps<{
  node: NodeSnapshot;
  history: HistorySnapshot | null;
  hours: HistoryHours;
  theme: Theme;
  loading: boolean;
  error: string;
}>();

const emit = defineEmits<{ back: []; range: [hours: HistoryHours] }>();

const ranges: { hours: HistoryHours; label: string }[] = [
  { hours: 6, label: "6 小时" },
  { hours: 24, label: "24 小时" },
  { hours: 168, label: "7 天" },
  { hours: 720, label: "30 天" },
  { hours: 2160, label: "90 天" },
];

const online = computed(() => props.node.online && !props.node.data_error);
const traffic = computed(() => trafficSummary(props.node.metrics));
const stats = computed(() => {
  const { metrics } = props.node;
  const percent = (value?: number | null) =>
    Number.isFinite(value) ? `${Math.round(Number(value))}%` : "—";
  return [
    { label: "CPU", value: percent(metrics.cpu_percent) },
    { label: "内存", value: percent(metrics.memory_used_percent) },
    { label: "存储", value: percent(metrics.disk_used_percent) },
    { label: "下载", value: formatRate(metrics.network_rx_rate_bps) },
    { label: traffic.value.label, value: traffic.value.total },
  ];
});

const rateSeries = computed<ChartSeries[]>(() => {
  void props.theme;
  const metrics = props.history?.metrics.filter((row) => row.node_id === props.node.id) ?? [];
  return [
    {
      id: "download",
      label: "下载",
      color: cssColor("--chart-download"),
      points: metrics.map((row) => ({ x: row.timestamp, y: row.network_rx_rate_bps })),
    },
    {
      id: "upload",
      label: "上传",
      color: cssColor("--chart-upload"),
      points: metrics.map((row) => ({ x: row.timestamp, y: row.network_tx_rate_bps })),
    },
  ];
});
</script>

<template>
  <section
    id="node-detail"
    class="flex flex-col gap-4 md:gap-5"
    aria-live="polite"
    :aria-busy="loading"
  >
    <!-- 顶部操作栏：返回与 nezha-dash Switch 胶囊时间范围 -->
    <div class="mt-2 flex flex-wrap items-center justify-between gap-3 md:mt-4">
      <button
        id="detail-back"
        type="button"
        class="inline-flex cursor-pointer items-center gap-1 text-sm font-medium text-muted-foreground transition-opacity duration-300 hover:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        @click="emit('back')"
      >
        <span aria-hidden="true">←</span> 返回节点列表
      </button>

      <div
        id="detail-range-switch"
        class="inline-flex w-fit select-none items-center gap-1 rounded-[50px] bg-stone-100 p-[3px] dark:bg-stone-800"
        aria-label="历史时间范围"
      >
        <button
          v-for="range in ranges"
          :key="range.hours"
          type="button"
          :data-hours="range.hours"
          class="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-3xl px-2.5 py-[5px] text-[12px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
          :class="
            hours === range.hours
              ? 'bg-white text-stone-950 shadow-sm dark:bg-stone-700 dark:text-stone-50'
              : 'text-stone-400 hover:text-stone-950 dark:text-stone-500 dark:hover:text-stone-50'
          "
          :aria-pressed="hours === range.hours"
          @click="emit('range', range.hours)"
        >
          {{ range.label }}
        </button>
      </div>
    </div>

    <!-- 1:1 复刻 nezha-dash ServerDetailClient 无边框透明概要区 -->
    <header id="detail-hero" class="flex flex-col gap-2.5">
      <h1 class="break-all text-xl font-semibold leading-none tracking-tight sm:text-2xl">
        {{ node.label }}
      </h1>

      <section class="flex flex-wrap items-start gap-x-5 gap-y-2">
        <div class="flex flex-col items-start gap-0.5">
          <p class="text-xs text-muted-foreground">状态</p>
          <span
            class="node-status inline-flex w-fit rounded-[6px] px-1.5 py-0.5 text-[10px] font-medium leading-tight text-white tabular-nums"
            :class="online ? 'bg-green-800' : 'bg-red-600'"
            :data-online="online"
          >
            {{ online ? `在线 ${formatUptime(node.metrics.uptime_seconds)}` : "下线" }}
          </span>
        </div>

        <div v-if="nodeRegion(node)" class="flex flex-col items-start gap-0.5">
          <p class="text-xs text-muted-foreground">地区</p>
          <div class="text-xs font-medium">{{ nodeRegion(node) }}</div>
        </div>

        <div v-for="stat in stats" :key="stat.label" class="flex flex-col items-start gap-0.5">
          <p class="text-xs text-muted-foreground">{{ stat.label }}</p>
          <div class="text-xs font-medium tabular-nums">{{ stat.value }}</div>
        </div>
      </section>

      <ServiceList :services="node.services ?? []" />
    </header>

    <!-- 加载状态 -->
    <div
      v-if="loading || error"
      id="detail-loading"
      class="nezha-card flex h-32 w-full items-center justify-center text-sm text-muted-foreground"
      role="status"
    >
      {{ error || `正在读取 ${node.label} 的历史数据…` }}
    </div>

    <!-- 详情主内容 -->
    <div v-if="!loading" id="detail-content" class="flex flex-col gap-4">
      <NetworkQuality :node="node" :history="history" :hours="hours" :theme="theme" />

      <!-- 网络速率 -->
      <Card>
        <CardHeader class="grid-cols-[1fr_auto] items-center">
          <CardTitle>网络速率</CardTitle>
          <div class="flex items-center gap-4 text-xs">
            <span
              v-for="item in rateSeries"
              :key="item.id"
              class="flex items-center gap-1.5 text-muted-foreground"
            >
              <span class="size-2 rounded-full" :style="{ backgroundColor: item.color }"></span>
              {{ item.label }}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <HistoryChart
            id="traffic-plot"
            empty-id="traffic-empty"
            empty-text="暂无速率历史"
            :series="rateSeries"
            kind="rate"
            :hours="hours"
            :theme="theme"
          />
        </CardContent>
      </Card>

      <!-- 节点规格与事件明细 -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <NodeFacts :node="node" />
        <NodeEvents :events="history?.annotations ?? []" :hours="hours" />
      </div>
    </div>
  </section>
</template>
