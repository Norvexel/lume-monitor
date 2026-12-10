<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Sortable from "sortablejs";
import type { HistorySnapshot, NodeSnapshot } from "../types";
import { displayProbeLabel } from "../domain/probes";
import NodeCard from "./NodeCard.vue";

const props = defineProps<{
  nodes: NodeSnapshot[];
  history: HistorySnapshot | null;
  now: number;
  search: string;
}>();

const emit = defineEmits<{ open: [id: string]; reorder: [order: string[]] }>();
const grid = ref<HTMLElement | null>(null);
let sortable: Sortable | undefined;
let restoreBefore: Node | null = null;

type SortKey = "default" | "name" | "latency" | "load";
const regionFilter = ref<string>("all");
const sortBy = ref<SortKey>("default");

const COUNTRY_NAMES: Record<string, string> = {
  US: "美国",
  JP: "日本",
  SG: "新加坡",
  HK: "香港",
  TW: "台湾",
  KR: "韩国",
  DE: "德国",
  GB: "英国",
  NL: "荷兰",
  FR: "法国",
  CN: "中国",
};

function isAlertNode(node: NodeSnapshot) {
  if (!node.online || node.data_error) return true;
  if ((node.probes ?? []).some((p) => Number(p.packet_loss_percent ?? 0) > 0)) return true;
  const { metrics } = node;
  return (
    (metrics.memory_used_percent ?? 0) >= 75 ||
    (metrics.disk_used_percent ?? 0) >= 75 ||
    (metrics.cpu_percent ?? 0) >= 85
  );
}

const filterTabs = computed(() => {
  const tabs: { id: string; label: string; count: number }[] = [
    { id: "all", label: "全部", count: props.nodes.length },
  ];
  const alertCount = props.nodes.filter(isAlertNode).length;
  if (alertCount > 0) {
    tabs.push({ id: "alert", label: "异常与偏高", count: alertCount });
  }
  const byCountry = new Map<string, number>();
  for (const node of props.nodes) {
    const key = node.country?.toUpperCase() || node.region || "";
    if (!key) continue;
    byCountry.set(key, (byCountry.get(key) ?? 0) + 1);
  }
  if (byCountry.size >= 2) {
    for (const [key, count] of byCountry.entries()) {
      tabs.push({ id: `country:${key}`, label: COUNTRY_NAMES[key] || key, count });
    }
  }
  return tabs;
});

watch(filterTabs, (tabs) => {
  if (!tabs.some((tab) => tab.id === regionFilter.value)) {
    regionFilter.value = "all";
  }
});

function primaryLatency(node: NodeSnapshot) {
  const ct = (node.probes ?? []).find(
    (p) => p.name === "carrier-ct" || displayProbeLabel(p).includes("电信"),
  );
  const target = ct ?? node.probes?.[0];
  return target?.success && target.duration_ms != null ? target.duration_ms : 99999;
}

function peakLoad(node: NodeSnapshot) {
  return Math.max(
    node.metrics.cpu_percent ?? 0,
    node.metrics.memory_used_percent ?? 0,
    node.metrics.disk_used_percent ?? 0,
  );
}

const filtered = computed(() => {
  const query = props.search.trim().toLocaleLowerCase("zh-CN");
  let list = props.nodes.filter((node) => {
    if (regionFilter.value === "alert" && !isAlertNode(node)) return false;
    if (regionFilter.value.startsWith("country:")) {
      const target = regionFilter.value.slice("country:".length);
      const key = node.country?.toUpperCase() || node.region || "";
      if (key !== target) return false;
    }
    if (!query) return true;
    return [node.label, node.region, node.country].some((value) =>
      value?.toLocaleLowerCase("zh-CN").includes(query),
    );
  });

  if (sortBy.value === "name") {
    list = [...list].sort((a, b) => a.label.localeCompare(b.label));
  } else if (sortBy.value === "latency") {
    list = [...list].sort((a, b) => primaryLatency(a) - primaryLatency(b));
  } else if (sortBy.value === "load") {
    list = [...list].sort((a, b) => peakLoad(b) - peakLoad(a));
  }
  return list;
});

const dragDisabled = computed(
  () => Boolean(props.search.trim()) || regionFilter.value !== "all" || sortBy.value !== "default",
);

function toggleSort(key: SortKey) {
  sortBy.value = sortBy.value === key ? "default" : key;
}

// SortableJS moves DOM nodes itself; put the row back and let Vue re-render from the new order.
onMounted(() => {
  if (!grid.value) return;
  sortable = Sortable.create(grid.value, {
    draggable: "[data-node]",
    animation: 180,
    delay: 220,
    delayOnTouchOnly: true,
    touchStartThreshold: 4,
    forceFallback: true,
    fallbackTolerance: 4,
    fallbackOnBody: true,
    ghostClass: "node-card-ghost",
    chosenClass: "node-card-chosen",
    dragClass: "node-card-drag",
    onStart: (event) => {
      restoreBefore = event.item.nextSibling;
    },
    onEnd: (event) => {
      const { item, from, oldDraggableIndex, newDraggableIndex } = event;
      from.insertBefore(item, restoreBefore);
      restoreBefore = null;
      if (oldDraggableIndex === undefined || newDraggableIndex === undefined) return;
      if (oldDraggableIndex === newDraggableIndex) return;
      const order = props.nodes.map((node) => node.id);
      const [moved] = order.splice(oldDraggableIndex, 1);
      order.splice(newDraggableIndex, 0, moved);
      emit("reorder", order);
    },
  });
});

watch(dragDisabled, (disabled) => sortable?.option("disabled", disabled));
onBeforeUnmount(() => sortable?.destroy());
</script>

<template>
  <section id="fleet-view" class="space-y-3">
    <!-- 分段筛选条 -->
    <div v-if="nodes.length" class="flex flex-wrap items-center justify-between gap-2">
      <div
        class="filter-rail inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[9px] bg-well p-[3px]"
        role="tablist"
        aria-label="节点筛选"
      >
        <button
          v-for="tab in filterTabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="regionFilter === tab.id"
          class="whitespace-nowrap rounded-[7px] px-2.5 py-1 text-[12.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :class="
            regionFilter === tab.id
              ? 'bg-sheet font-semibold text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          "
          @click="regionFilter = tab.id"
        >
          {{ tab.label }} <span class="ml-0.5 text-[11.5px] opacity-75">({{ tab.count }})</span>
        </button>
      </div>

      <span class="hidden text-[12px] text-faint lg:inline">
        点击任意行展开 24h 探针与硬件 · 展开后可进入完整图表
      </span>
    </div>

    <!-- 信号矩阵主表 -->
    <div class="surface-sheet overflow-hidden rounded-[13px]">
      <!-- 桌面端列头（移动端隐藏） -->
      <div
        v-if="filtered.length"
        class="matrix-thead border-b bg-sheet-alt text-[12px] font-semibold text-muted-foreground"
      >
        <button
          type="button"
          class="inline-flex items-center gap-1 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="toggleSort('name')"
        >
          节点与服务
          <span v-if="sortBy === 'name'" aria-hidden="true">↓</span>
        </button>
        <span>运行时长</span>
        <button
          type="button"
          class="inline-flex items-center gap-1 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="toggleSort('latency')"
        >
          电信 24h
          <span v-if="sortBy === 'latency'" aria-hidden="true">↑</span>
        </button>
        <span>联通 24h</span>
        <span>移动 24h</span>
        <button
          type="button"
          class="inline-flex items-center gap-1 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="toggleSort('load')"
        >
          CPU / 内存 / 磁盘
          <span v-if="sortBy === 'load'" aria-hidden="true">↓</span>
        </button>
        <span class="matrix-th-traffic text-right">周期流量</span>
      </div>

      <!-- 节点行容器（保持 #node-grid 供 SortableJS 与测试使用） -->
      <div id="node-grid" ref="grid" class="flex flex-col" aria-live="polite">
        <NodeCard
          v-for="node in filtered"
          :key="node.id"
          :node="node"
          :history="history"
          :now="now"
          @open="emit('open', $event)"
        />
      </div>

      <!-- 搜索或筛选为空状态 -->
      <div
        v-if="!filtered.length"
        class="flex flex-col items-center justify-center px-6 py-12 text-center"
      >
        <strong class="text-sm font-medium text-foreground">没有符合条件的节点</strong>
        <span class="mt-1 text-sm text-muted-foreground">请尝试调整搜索词或切换筛选分组</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.filter-rail {
  scrollbar-width: none;
}
.filter-rail::-webkit-scrollbar {
  display: none;
}

.matrix-thead {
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
  height: 40px;
  padding: 0 18px 0 12px;
}

@media (max-width: 1080px) {
  .matrix-thead {
    grid-template-columns:
      minmax(150px, 1.25fr)
      116px
      minmax(92px, 0.9fr)
      minmax(92px, 0.9fr)
      minmax(92px, 0.9fr)
      minmax(138px, 1fr);
  }
  .matrix-th-traffic {
    display: none;
  }
}

@media (max-width: 767px) {
  .matrix-thead {
    display: none;
  }
}

/* 原位置留下清晰占位，提示松手后行会落在这里 */
#node-grid :deep(.node-card-ghost) {
  background: hsl(var(--well));
  box-shadow: inset 0 0 0 1.5px hsl(var(--brand) / 0.45);
}
#node-grid :deep(.node-card-ghost > *) {
  visibility: hidden;
}

/* 跟随指针的副本：无过渡、轻微抬起 */
:global(.node-card-drag) {
  cursor: grabbing !important;
  opacity: 1 !important;
  transition: none !important;
  background: hsl(var(--sheet)) !important;
  border-radius: 10px;
  box-shadow: 0 16px 36px -10px rgb(0 0 0 / 0.42);
}
:global(body:has(.node-card-drag)) {
  cursor: grabbing;
  user-select: none;
}
</style>
