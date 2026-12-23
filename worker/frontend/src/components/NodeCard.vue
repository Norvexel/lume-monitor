<script setup lang="ts">
import { computed } from "vue";
import type { HistorySnapshot, NodeSnapshot, Probe } from "../types";
import {
  aggregateMetricEnergy,
  allProbes,
  displayProbeLabel,
  ribbonCells,
  shortProbeLabel,
  windowLoss,
  withoutRegionSuffix,
  type RibbonCell,
} from "../domain/probes";
import { nodeCountryCode } from "../domain/nodes";
import { formatLoss, formatRateMbps } from "../domain/format";
import { trafficSummary } from "../domain/traffic";
import ServerFlag from "./ServerFlag.vue";
import WaveformSpark from "./WaveformSpark.vue";
import ResourceGauge from "./ResourceGauge.vue";

const props = defineProps<{ node: NodeSnapshot; history: HistorySnapshot | null; now: number }>();
const emit = defineEmits<{ open: [id: string] }>();

const probes = computed(() => allProbes(props.node));
const traffic = computed(() => trafficSummary(props.node.metrics));
const online = computed(() => props.node.online && !props.node.data_error);
const countryCode = computed(() => nodeCountryCode(props.node));

interface ProbeSlot {
  key: string;
  shortLabel: string;
  probe: Probe;
  cells: RibbonCell[];
  latency: number | null;
  lossPercent: number | null;
  hasLoss: boolean;
}

function buildSlot(key: string, shortLabel: string, probe: Probe): ProbeSlot {
  const lossBuckets = aggregateMetricEnergy(props.node.id, probe, "loss", props.history, props.now);
  const latencyBuckets = aggregateMetricEnergy(
    props.node.id,
    probe,
    "latency",
    props.history,
    props.now,
  );
  const cells = ribbonCells(latencyBuckets, lossBuckets);
  const latency = probe.success && probe.duration_ms != null ? Math.round(probe.duration_ms) : null;
  const currentLoss =
    probe.packet_loss_percent != null && probe.packet_loss_percent > 0
      ? probe.packet_loss_percent
      : null;
  const histLoss = windowLoss(lossBuckets);
  const lossPercent = currentLoss ?? histLoss;
  const hasLoss = (currentLoss ?? 0) > 0 || (histLoss ?? 0) >= 1;
  return {
    key,
    shortLabel,
    probe,
    cells,
    latency,
    lossPercent,
    hasLoss,
  };
}

// 优先提取三网（电信 / 联通 / 移动）作为主波形区；若无三网（如出口节点），展示其实际探测（最多 3 个）
const probeLayout = computed<{ primary: ProbeSlot[]; secondary: ProbeSlot[] }>(() => {
  const list = probes.value;
  const findBy = (name: string, keyword: string) =>
    list.find((p) => p.name === name || displayProbeLabel(p).includes(keyword)) ?? null;

  const ct = findBy("carrier-ct", "电信");
  const cu = findBy("carrier-cu", "联通");
  const cm = findBy("carrier-cm", "移动");

  if (ct || cu || cm) {
    const picked = new Set<string>();
    const primary: ProbeSlot[] = [];
    for (const [key, label, probe] of [
      ["ct", "电信", ct],
      ["cu", "联通", cu],
      ["cm", "移动", cm],
    ] as const) {
      if (probe) {
        picked.add(probe.name);
        primary.push(buildSlot(key, label, probe));
      }
    }
    const secondary = list
      .filter((p) => !picked.has(p.name))
      .map((p) => buildSlot(p.name, shortProbeLabel(p), p));
    return { primary, secondary };
  }

  const primary = list
    .slice(0, 3)
    .map((p) => buildSlot(p.name, p.category === "external" ? "公网" : shortProbeLabel(p), p));
  const secondary = list.slice(3).map((p) => buildSlot(p.name, shortProbeLabel(p), p));
  return { primary, secondary };
});

const primaryGridClass = computed(() => {
  const len = probeLayout.value.primary.length;
  if (len <= 1) return "grid-cols-1";
  if (len === 2) return "grid-cols-2";
  return "grid-cols-3";
});

function openDetail() {
  emit("open", props.node.id);
}
</script>

<template>
  <article
    class="node-card nezha-card group flex cursor-pointer flex-col gap-2.5 p-3 transition-all hover:shadow-sm hover:ring-1 hover:ring-stone-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-stone-700 md:px-5"
    :data-node="node.id"
    role="button"
    tabindex="0"
    :aria-label="`查看 ${node.label} 节点详情`"
    @click="openDetail"
    @keydown.enter.prevent="openDetail"
    @keydown.space.prevent="openDetail"
  >
    <!-- 顶栏：1:1 复刻 nezha-dash 绿/红状态点 + 国旗小图标 + 粗体名称 -->
    <div class="flex min-w-0 items-center gap-2">
      <span
        class="h-2 w-2 shrink-0 self-center rounded-full"
        :class="online ? 'bg-green-500' : 'bg-red-500'"
        aria-hidden="true"
      ></span>
      <ServerFlag v-if="countryCode" :code="countryCode" />
      <p class="node-title truncate text-sm font-bold tracking-tight text-foreground">
        {{ withoutRegionSuffix(node.label) }}
      </p>
      <span class="node-status sr-only" :data-online="online">
        {{ online ? "在线" : "下线" }}
      </span>
    </div>

    <!-- 数据异常兜底 -->
    <div
      v-if="node.data_error"
      class="rounded-[8px] bg-secondary px-3 py-3 text-center text-xs text-muted-foreground"
    >
      暂无有效数据 · Agent 完成首次上报后自动显示
    </div>

    <template v-else>
      <!-- 1:1 复刻 nezha-dash ServerCard 5 列主机指标（CPU / 内存 / 存储 / 上传 / 下载，速度固定 M/s） -->
      <section class="grid grid-cols-6 items-start gap-x-3 gap-y-2 sm:grid-cols-5 sm:gap-3">
        <ResourceGauge
          class="col-span-2 sm:col-span-1"
          short-label="CPU"
          label="处理器"
          :value="node.metrics.cpu_percent"
        />
        <ResourceGauge
          class="col-span-2 sm:col-span-1"
          short-label="内存"
          label="内存"
          :value="node.metrics.memory_used_percent"
        />
        <ResourceGauge
          class="col-span-2 sm:col-span-1"
          short-label="存储"
          label="磁盘"
          :value="node.metrics.disk_used_percent"
        />
        <div class="node-network-row col-span-3 flex min-w-0 flex-col gap-0.5 sm:col-span-1">
          <p class="text-xs leading-tight text-muted-foreground">上传</p>
          <div class="truncate text-xs font-semibold leading-tight tabular-nums text-foreground">
            {{ formatRateMbps(node.metrics.network_tx_rate_bps) }}
          </div>
        </div>
        <div class="col-span-3 flex min-w-0 flex-col gap-0.5 sm:col-span-1">
          <p class="text-xs leading-tight text-muted-foreground">下载</p>
          <div class="truncate text-xs font-semibold leading-tight tabular-nums text-foreground">
            {{ formatRateMbps(node.metrics.network_rx_rate_bps) }}
          </div>
        </div>
      </section>

      <!-- 1:1 复刻 nezha-dash showNetTransfer 双胶囊总流量徽章 -->
      <section class="node-network-row flex items-center justify-between gap-1.5 tabular-nums">
        <span class="sr-only">{{ traffic.label }}</span>
        <span
          class="flex-1 truncate rounded-[8px] bg-secondary px-2 py-0.5 text-center text-[11px] font-medium text-secondary-foreground shadow-sm shadow-neutral-200/30 dark:shadow-none"
        >
          上传: ↑ {{ traffic.tx }}
        </span>
        <span
          class="flex-1 truncate rounded-[8px] border border-border px-2 py-0.5 text-center text-[11px] font-medium text-foreground shadow-sm shadow-neutral-200/30 dark:shadow-none"
        >
          下载: ↓ {{ traffic.rx }}
        </span>
      </section>

      <!-- Lume 三网 / 线路质量 24h 波形区 -->
      <div class="flex-1 border-t border-border/70 pt-2.5">
        <template v-if="probeLayout.primary.length">
          <div class="grid gap-3" :class="primaryGridClass">
            <div
              v-for="slot in probeLayout.primary"
              :key="slot.key"
              class="flex min-w-0 flex-col gap-1"
            >
              <div class="flex items-baseline justify-between gap-1 leading-none">
                <span class="truncate text-[11px] text-muted-foreground">
                  {{ slot.shortLabel }}
                </span>
                <div class="flex shrink-0 items-baseline gap-1">
                  <span
                    class="whitespace-nowrap text-xs font-semibold tabular-nums text-foreground"
                    data-value="latency"
                  >
                    {{ slot.latency ?? "—"
                    }}<small class="ml-0.5 text-[10px] font-normal text-muted-foreground">ms</small>
                  </span>
                  <span
                    v-if="slot.hasLoss && slot.lossPercent != null"
                    class="whitespace-nowrap rounded bg-red-500/15 px-1 py-[1px] text-[10px] font-semibold tabular-nums text-red-600 dark:text-red-400"
                    data-value="loss"
                  >
                    {{ formatLoss(slot.lossPercent) }}
                  </span>
                  <span v-else class="sr-only" data-value="loss">
                    {{ slot.lossPercent == null ? "—" : formatLoss(slot.lossPercent) }}
                  </span>
                </div>
              </div>
              <div data-metric="latency">
                <WaveformSpark
                  :cells="slot.cells"
                  :label="displayProbeLabel(slot.probe)"
                  :alert="slot.hasLoss"
                />
              </div>
            </div>
          </div>

          <!-- 节点互联 / 额外探针紧凑行 -->
          <div
            v-if="probeLayout.secondary.length"
            class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-tight"
          >
            <span
              v-for="extra in probeLayout.secondary"
              :key="extra.key"
              class="inline-flex items-center gap-1.5 text-muted-foreground"
            >
              <span
                class="h-1.5 w-1.5 rounded-full"
                :class="extra.hasLoss ? 'bg-red-500' : 'bg-green-500'"
                aria-hidden="true"
              ></span>
              <span class="max-w-[130px] truncate">{{ extra.shortLabel }}</span>
              <span class="font-semibold tabular-nums text-foreground">
                {{ extra.latency != null ? `${extra.latency}ms` : "—" }}
              </span>
              <span
                v-if="extra.hasLoss && extra.lossPercent != null"
                class="rounded bg-red-500/15 px-1 text-[10px] font-semibold tabular-nums text-red-600 dark:text-red-400"
              >
                {{ formatLoss(extra.lossPercent) }}
              </span>
            </span>
          </div>
        </template>

        <p v-else class="text-[11px] text-muted-foreground">此节点仅监测基础资源与服务</p>
      </div>
    </template>
  </article>
</template>
