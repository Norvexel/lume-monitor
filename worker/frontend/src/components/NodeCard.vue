<script setup lang="ts">
import { computed, ref } from "vue";
import type { HistorySnapshot, NodeSnapshot, Probe } from "../types";
import {
  aggregateMetricEnergy,
  allProbes,
  displayProbeLabel,
  ribbonCells,
  serviceDisplayLabel,
  shortProbeLabel,
  windowLoss,
  withoutRegionSuffix,
  type RibbonCell,
} from "../domain/probes";
import { nodeRegion } from "../domain/nodes";
import { formatCapacity, formatLoss, formatRate, formatUptime } from "../domain/format";
import { trafficSummary } from "../domain/traffic";
import AppIcon from "./AppIcon.vue";
import WaveformSpark from "./WaveformSpark.vue";
import ProbeRow from "./ProbeRow.vue";
import ResourceGauge from "./ResourceGauge.vue";

const props = defineProps<{ node: NodeSnapshot; history: HistorySnapshot | null; now: number }>();
const emit = defineEmits<{ open: [id: string] }>();

const expanded = ref(false);

const probes = computed(() => allProbes(props.node));
const traffic = computed(() => trafficSummary(props.node.metrics));
const online = computed(() => props.node.online && !props.node.data_error);
const region = computed(() => nodeRegion(props.node));
const primaryService = computed(() => {
  const first = props.node.services?.[0];
  return first ? serviceDisplayLabel(first) : "";
});

interface CarrierSlot {
  key: string;
  shortLabel: string;
  badge?: string;
  probe: Probe | null;
  cells: RibbonCell[];
  latency: number | null;
  lossPercent: number | null;
  hasLoss: boolean;
}

function buildSlot(
  key: string,
  fallbackLabel: string,
  probe: Probe | null,
  badge?: string,
): CarrierSlot {
  if (!probe) {
    return {
      key,
      shortLabel: fallbackLabel,
      probe: null,
      cells: [],
      latency: null,
      lossPercent: null,
      hasLoss: false,
    };
  }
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
    shortLabel: fallbackLabel,
    badge,
    probe,
    cells,
    latency,
    lossPercent,
    hasLoss,
  };
}

// 矩阵三网槽位：优先匹配电信 / 联通 / 移动；无三网参考时（如出口节点或单探针）在首列展示其实际探测
const carrierSlots = computed<CarrierSlot[]>(() => {
  const list = probes.value;
  const findBy = (name: string, keyword: string) =>
    list.find((p) => p.name === name || displayProbeLabel(p).includes(keyword)) ?? null;

  const ct = findBy("carrier-ct", "电信");
  const cu = findBy("carrier-cu", "联通");
  const cm = findBy("carrier-cm", "移动");

  if (ct || cu || cm) {
    return [buildSlot("ct", "电信", ct), buildSlot("cu", "联通", cu), buildSlot("cm", "移动", cm)];
  }
  const primary = list[0] ?? null;
  const badge = primary
    ? primary.category === "external"
      ? "公网"
      : shortProbeLabel(primary)
    : undefined;
  return [
    buildSlot("p0", primary ? shortProbeLabel(primary) : "线路", primary, badge),
    buildSlot("p1", "—", list[1] ?? null),
    buildSlot("p2", "—", list[2] ?? null),
  ];
});

const hasActiveLoss = computed(() =>
  probes.value.some((p) => Number(p.packet_loss_percent ?? 0) > 0),
);
const hasResourceWarn = computed(
  () =>
    (props.node.metrics.memory_used_percent ?? 0) >= 75 ||
    (props.node.metrics.disk_used_percent ?? 0) >= 75 ||
    (props.node.metrics.cpu_percent ?? 0) >= 85,
);

const statusDotClass = computed(() => {
  if (!online.value) return "bg-muted-foreground/45";
  if (hasActiveLoss.value) return "bg-status-bad";
  if (hasResourceWarn.value) return "bg-status-warn";
  return "bg-brand";
});

const hardwareSummary = computed(() => {
  const { metrics } = props.node;
  const parts: string[] = [];
  if (Number.isInteger(metrics.cpu_count) && Number(metrics.cpu_count) > 0) {
    parts.push(`${metrics.cpu_count} vCPU`);
  }
  const mem = formatCapacity(metrics.memory_total_bytes);
  if (mem !== "—") parts.push(mem);
  const disk = formatCapacity(metrics.disk_total_bytes);
  if (disk !== "—") parts.push(disk);
  return parts.length ? parts.join(" · ") : "—";
});

function toggleExpand() {
  expanded.value = !expanded.value;
}
</script>

<template>
  <article
    class="node-card matrix-row group border-b last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    :data-node="node.id"
    :data-expanded="expanded"
    role="button"
    tabindex="0"
    :aria-expanded="expanded"
    :aria-label="expanded ? `收起 ${node.label} 探针详情` : `展开 ${node.label} 探针详情`"
    @click="toggleExpand"
    @keydown.enter.prevent="toggleExpand"
    @keydown.space.prevent="toggleExpand"
  >
    <!-- 矩阵主行（桌面 7 列对齐，移动端 < 768px 自动转为 3 列堆叠台账） -->
    <div
      class="matrix-row-main transition-colors group-hover:bg-sheet-alt"
      :class="expanded ? 'bg-sheet-alt' : ''"
    >
      <!-- 第 1 列：展开指示箭头 + 节点名称 + 地区/服务 -->
      <div class="matrix-node-cell flex min-w-0 items-center gap-2">
        <span
          class="expand-toggle inline-flex size-6 shrink-0 items-center justify-center rounded-md text-faint transition-colors group-hover:text-foreground"
          aria-hidden="true"
        >
          <AppIcon
            name="chevron"
            class="h-3.5 w-3.5 transition-transform duration-150 ease-out"
            :class="expanded ? 'rotate-90 text-brand' : ''"
          />
        </span>

        <div class="min-w-0 flex-1">
          <div class="node-title truncate text-[14px] font-semibold leading-snug text-foreground">
            {{ withoutRegionSuffix(node.label) }}
          </div>
          <div class="mt-0.5 truncate text-[12px] leading-tight text-faint">
            <template v-if="region && primaryService">{{ region }} · {{ primaryService }}</template>
            <template v-else-if="region">{{ region }}</template>
            <template v-else-if="primaryService">{{ primaryService }}</template>
            <template v-else>{{ node.system?.hostname || node.id }}</template>
          </div>
        </div>
      </div>

      <!-- 第 2 列：在线状态与运行时长 -->
      <div
        class="matrix-status-cell flex items-center gap-1.5 whitespace-nowrap text-[12.5px] text-muted-foreground"
      >
        <span
          class="size-[7px] shrink-0 rounded-full"
          :class="statusDotClass"
          aria-hidden="true"
        ></span>
        <span class="node-status tabular-nums" :data-online="online">
          {{ online ? `在线 ${formatUptime(node.metrics.uptime_seconds)}` : "下线" }}
        </span>
      </div>

      <!-- 数据异常兜底 -->
      <div
        v-if="node.data_error"
        class="col-span-full py-2 text-[13px] text-muted-foreground md:col-span-5"
      >
        暂无有效数据 · Agent 完成首次上报后自动显示
      </div>

      <template v-else>
        <!-- 第 3–5 列：三网 24h 波形（电信 / 联通 / 移动，或出口公网探针） -->
        <div
          v-for="slot in carrierSlots"
          :key="slot.key"
          class="matrix-carrier-cell flex min-w-0 flex-col gap-1"
        >
          <template v-if="slot.probe">
            <div
              class="flex items-baseline justify-between gap-1 text-[12.5px] leading-none md:text-[13px]"
            >
              <span class="whitespace-nowrap font-semibold tabular-nums" data-value="latency">
                <span class="mr-0.5 text-[11px] font-normal text-faint md:hidden">
                  {{ slot.badge || slot.shortLabel }}
                </span>
                {{ slot.latency ?? "—"
                }}<small class="ml-0.5 text-[10.5px] font-normal text-faint">ms</small>
              </span>
              <span
                v-if="slot.hasLoss && slot.lossPercent != null"
                class="whitespace-nowrap rounded bg-status-bad/15 px-1 py-[1px] text-[10.5px] font-semibold tabular-nums text-status-bad"
                data-value="loss"
              >
                {{ formatLoss(slot.lossPercent) }}
              </span>
              <span
                v-else-if="slot.badge"
                class="hidden text-[11px] text-faint md:inline"
                data-value="loss"
              >
                {{ slot.badge }}
              </span>
              <span v-else class="sr-only" data-value="loss">
                {{ slot.lossPercent == null ? "—" : formatLoss(slot.lossPercent) }}
              </span>
            </div>
            <div data-metric="latency">
              <WaveformSpark
                :cells="slot.cells"
                :label="displayProbeLabel(slot.probe)"
                :alert="slot.hasLoss"
              />
            </div>
          </template>
          <span v-else class="text-[12px] text-faint">—</span>
        </div>

        <!-- 第 6 列：CPU / 内存 / 磁盘 紧凑刻度 -->
        <div class="matrix-res-cell grid grid-cols-3 gap-2">
          <ResourceGauge
            short-label="CPU"
            label="处理器"
            :value="node.metrics.cpu_percent"
            compact
          />
          <ResourceGauge
            short-label="内存"
            label="内存"
            :value="node.metrics.memory_used_percent"
            compact
          />
          <ResourceGauge
            short-label="磁盘"
            label="磁盘"
            :value="node.metrics.disk_used_percent"
            :warning="75"
            compact
          />
        </div>

        <!-- 第 7 列：实时速率与周期流量（保留两行 .node-network-row 语义，无 title 属性） -->
        <div
          class="matrix-traffic-cell flex flex-col items-end justify-center gap-0.5 text-right text-[12px] leading-tight tabular-nums"
        >
          <div class="node-network-row sr-only">
            <span>实时速率</span>
            <span>↑ {{ formatRate(node.metrics.network_tx_rate_bps) }}</span>
            <span>↓ {{ formatRate(node.metrics.network_rx_rate_bps) }}</span>
          </div>
          <div class="node-network-row flex flex-col items-end gap-0.5">
            <span class="sr-only">{{ traffic.label }}</span>
            <span class="text-muted-foreground">
              <span class="text-faint">↑</span>{{ " "
              }}<strong class="font-semibold text-foreground">{{ traffic.tx }}</strong>
            </span>
            <span class="text-muted-foreground">
              <span class="text-faint">↓</span>{{ " "
              }}<strong class="font-semibold text-foreground">{{ traffic.rx }}</strong>
            </span>
          </div>
        </div>
      </template>
    </div>

    <!-- 内联 24h 探针与硬件详情抽屉（点击任意行展开，内含进入完整历史图表的独立入口） -->
    <div
      v-if="expanded"
      class="matrix-expand border-t bg-sheet-expand px-4 py-4 md:pl-11 md:pr-6"
      @click.stop
    >
      <template v-if="node.data_error">
        <div class="col-span-full flex flex-wrap items-center justify-between gap-3">
          <p class="text-[13px] text-muted-foreground">
            暂无有效数据，Agent 完成首次上报后自动显示。
          </p>
          <button
            type="button"
            class="open-detail-button inline-flex items-center gap-1 rounded-[7px] bg-brand/15 px-3 py-1.5 text-[12.5px] font-semibold text-brand transition-colors hover:bg-brand/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="emit('open', node.id)"
          >
            查看节点详情 <span aria-hidden="true">→</span>
          </button>
        </div>
      </template>

      <template v-else>
        <div class="min-w-0">
          <div class="mb-2.5 flex items-center justify-between gap-2">
            <span class="text-[12px] font-semibold text-muted-foreground">
              完整 24 小时探针与节点互联
            </span>
          </div>
          <div
            v-if="probes.length"
            class="grid grid-cols-[fit-content(6.5rem)_minmax(0,1fr)_auto_auto] gap-x-3 gap-y-2"
          >
            <ProbeRow
              v-for="probe in probes"
              :key="probe.name"
              :node="node"
              :probe="probe"
              :history="history"
              :now="now"
            />
          </div>
          <p v-else class="text-[13px] text-muted-foreground">此节点仅监测服务与基础资源</p>
        </div>

        <div class="flex flex-col justify-between gap-4">
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[12.5px]">
            <div>
              <dt class="text-[11.5px] text-faint">硬件配置</dt>
              <dd class="mt-0.5 font-semibold tabular-nums text-foreground">
                {{ hardwareSummary }}
              </dd>
            </div>
            <div>
              <dt class="text-[11.5px] text-faint">操作系统</dt>
              <dd class="mt-0.5 truncate font-semibold text-foreground">
                {{ node.system?.os || "—" }}
              </dd>
            </div>
            <div>
              <dt class="text-[11.5px] text-faint">实时速率</dt>
              <dd class="mt-0.5 font-semibold tabular-nums text-foreground">
                ↑ {{ formatRate(node.metrics.network_tx_rate_bps) }} / ↓
                {{ formatRate(node.metrics.network_rx_rate_bps) }}
              </dd>
            </div>
            <div>
              <dt class="text-[11.5px] text-faint">{{ traffic.label }}</dt>
              <dd class="mt-0.5 font-semibold tabular-nums text-foreground">
                ↑ {{ traffic.tx }} / ↓ {{ traffic.rx }}
              </dd>
            </div>
          </dl>

          <div class="flex justify-end">
            <button
              type="button"
              class="open-detail-button inline-flex items-center gap-1 rounded-[7px] bg-brand/15 px-3 py-1.5 text-[12.5px] font-semibold text-brand transition-colors hover:bg-brand/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              @click="emit('open', node.id)"
            >
              查看完整历史图表 <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </template>
    </div>
  </article>
</template>

<style scoped>
.matrix-row-main {
  display: grid;
  grid-template-columns:
    minmax(175px, 1.3fr)
    124px
    minmax(108px, 0.92fr)
    minmax(108px, 0.92fr)
    minmax(108px, 0.92fr)
    minmax(162px, 1.12fr)
    108px;
  align-items: center;
  gap: 12px;
  min-height: 62px;
  padding: 10px 18px 10px 12px;
  cursor: pointer;
}

.matrix-expand {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(240px, 0.9fr);
  gap: 24px;
}

@media (max-width: 1080px) {
  .matrix-row-main {
    grid-template-columns:
      minmax(150px, 1.25fr)
      116px
      minmax(92px, 0.9fr)
      minmax(92px, 0.9fr)
      minmax(92px, 0.9fr)
      minmax(138px, 1fr);
  }
  .matrix-traffic-cell {
    display: none;
  }
}

@media (max-width: 767px) {
  .matrix-row-main {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px 8px;
    padding: 13px 14px 13px 10px;
  }
  .matrix-node-cell {
    grid-column: 1 / 3;
  }
  .matrix-status-cell {
    grid-column: 3 / 4;
    justify-content: flex-end;
  }
  .matrix-res-cell {
    grid-column: 1 / -1;
    padding-top: 8px;
    border-top: 1px solid hsl(var(--border));
  }
  .matrix-traffic-cell {
    display: none;
  }
  .matrix-expand {
    grid-template-columns: 1fr;
    gap: 14px;
  }
}
</style>
