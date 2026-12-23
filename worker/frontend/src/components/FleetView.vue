<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Sortable from "sortablejs";
import type { HistorySnapshot, NodeSnapshot } from "../types";
import { formatBytes, formatRateMbps } from "../domain/format";
import { nodeCountryCode, nodeRegion } from "../domain/nodes";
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

type StatusFilter = "all" | "online" | "offline";

const statusFilter = ref<StatusFilter>("all");
const networkSort = ref(false);
const regionFilter = ref<string>("all");
const inlineMode = ref(false);

// nezha-dash 标志性“概览 / 当前时间”实时时钟
const clock = ref({ hh: "00", mm: "00", ss: "00" });
let clockTimer: ReturnType<typeof setInterval> | undefined;

function updateClock() {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  clock.value = { hh: get("hour"), mm: get("minute"), ss: get("second") };
}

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

function isOnlineNode(node: NodeSnapshot) {
  return node.online && !node.data_error;
}

const overview = computed(() => {
  const list = props.nodes;
  let online = 0;
  let offline = 0;
  let txTotal = 0;
  let rxTotal = 0;
  let txRate = 0;
  let rxRate = 0;

  for (const node of list) {
    if (isOnlineNode(node)) {
      online += 1;
      txRate += Math.max(0, Number(node.metrics.network_tx_rate_bps) || 0);
      rxRate += Math.max(0, Number(node.metrics.network_rx_rate_bps) || 0);
    } else {
      offline += 1;
    }
    if (node.metrics.network_valid !== false) {
      txTotal += Math.max(0, Number(node.metrics.traffic_cycle?.tx_bytes) || 0);
      rxTotal += Math.max(0, Number(node.metrics.traffic_cycle?.rx_bytes) || 0);
    }
  }

  return { total: list.length, online, offline, txTotal, rxTotal, txRate, rxRate };
});

const regionTabs = computed(() => {
  const tabs: { id: string; label: string; count?: number }[] = [{ id: "all", label: "全部" }];
  const byCountry = new Map<string, number>();
  for (const node of props.nodes) {
    if (statusFilter.value === "online" && !isOnlineNode(node)) continue;
    if (statusFilter.value === "offline" && isOnlineNode(node)) continue;
    const key = nodeCountryCode(node) || nodeRegion(node);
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

watch(regionTabs, (tabs) => {
  if (!tabs.some((tab) => tab.id === regionFilter.value)) {
    regionFilter.value = "all";
  }
});

function totalRate(node: NodeSnapshot) {
  if (!isOnlineNode(node)) return -1;
  return (
    Math.max(0, Number(node.metrics.network_tx_rate_bps) || 0) +
    Math.max(0, Number(node.metrics.network_rx_rate_bps) || 0)
  );
}

const filtered = computed(() => {
  const query = props.search.trim().toLocaleLowerCase("zh-CN");
  let list = props.nodes.filter((node) => {
    if (statusFilter.value === "online" && !isOnlineNode(node)) return false;
    if (statusFilter.value === "offline" && isOnlineNode(node)) return false;
    if (regionFilter.value.startsWith("country:")) {
      const target = regionFilter.value.slice("country:".length);
      const key = nodeCountryCode(node) || nodeRegion(node);
      if (key !== target) return false;
    }
    if (!query) return true;
    return [node.label, node.region, node.country].some((value) =>
      value?.toLocaleLowerCase("zh-CN").includes(query),
    );
  });

  if (networkSort.value) {
    list = [...list].sort((a, b) => totalRate(b) - totalRate(a));
  }
  return list;
});

const dragDisabled = computed(
  () =>
    Boolean(props.search.trim()) ||
    statusFilter.value !== "all" ||
    regionFilter.value !== "all" ||
    networkSort.value,
);

function selectTotal() {
  networkSort.value = false;
  statusFilter.value = "all";
}

function selectStatus(target: "online" | "offline") {
  networkSort.value = false;
  statusFilter.value = statusFilter.value === target ? "all" : target;
}

function toggleNetworkSort() {
  statusFilter.value = "all";
  networkSort.value = !networkSort.value;
}

function toggleInlineMode() {
  inlineMode.value = !inlineMode.value;
  try {
    localStorage.setItem("lume-inline", inlineMode.value ? "1" : "0");
  } catch {
    // 忽略隐私模式存储限制
  }
}

// SortableJS moves DOM nodes itself; put the card back and let Vue re-render from the new order.
onMounted(() => {
  updateClock();
  clockTimer = setInterval(updateClock, 1000);
  try {
    inlineMode.value = localStorage.getItem("lume-inline") === "1";
  } catch {
    // ignore
  }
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
onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer);
  sortable?.destroy();
});
</script>

<template>
  <section id="fleet-view" class="flex flex-col gap-4 md:gap-6">
    <!-- nezha-dash 标志性“概览 + 当前时间” -->
    <section class="mt-4 flex flex-col md:mt-8">
      <p class="text-base font-semibold">概览</p>
      <div class="flex items-center gap-1">
        <p class="text-sm font-medium opacity-50">当前时间</p>
        <div class="flex items-center text-sm font-medium tabular-nums">
          <span>{{ clock.hh }}</span>
          <span class="mb-px opacity-50">:</span>
          <span>{{ clock.mm }}</span>
          <span class="mb-px opacity-50">:</span>
          <span>{{ clock.ss }}</span>
        </div>
      </div>
    </section>

    <!-- 1:1 复刻 nezha-dash ServerOverviewClient 四格概览卡 -->
    <section
      v-if="nodes.length"
      class="grid grid-cols-2 gap-4 lg:grid-cols-4"
      aria-label="舰队概览"
    >
      <!-- 服务器总数 -->
      <button
        type="button"
        class="nezha-card group flex cursor-pointer items-center px-6 py-3 text-left transition-all hover:ring-2 hover:ring-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-blue-600"
        @click="selectTotal"
      >
        <section class="flex flex-col gap-1">
          <p class="text-sm font-medium md:text-base">服务器总数</p>
          <div class="flex min-h-7 items-center gap-2">
            <span class="relative flex h-2 w-2">
              <span class="relative inline-flex h-2 w-2 rounded-full bg-blue-500"></span>
            </span>
            <div class="text-lg font-semibold tabular-nums">{{ overview.total }}</div>
          </div>
        </section>
      </button>

      <!-- 在线服务器 -->
      <button
        type="button"
        class="nezha-card flex cursor-pointer items-center px-6 py-3 text-left transition-all hover:ring-2 hover:ring-green-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-green-600"
        :class="statusFilter === 'online' ? 'ring-2 ring-green-500 dark:ring-green-600' : ''"
        @click="selectStatus('online')"
      >
        <section class="flex flex-col gap-1">
          <p class="text-sm font-medium md:text-base">在线服务器</p>
          <div class="flex min-h-7 items-center gap-2">
            <span class="relative flex h-2 w-2">
              <span
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75"
              ></span>
              <span class="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
            </span>
            <div class="text-lg font-semibold tabular-nums">{{ overview.online }}</div>
          </div>
        </section>
      </button>

      <!-- 离线服务器 -->
      <button
        type="button"
        class="nezha-card flex cursor-pointer items-center px-6 py-3 text-left transition-all hover:ring-2 hover:ring-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-red-600"
        :class="statusFilter === 'offline' ? 'ring-2 ring-red-500 dark:ring-red-600' : ''"
        @click="selectStatus('offline')"
      >
        <section class="flex flex-col gap-1">
          <p class="text-sm font-medium md:text-base">离线服务器</p>
          <div class="flex min-h-7 items-center gap-2">
            <span class="relative flex h-2 w-2">
              <span
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"
              ></span>
              <span class="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
            </span>
            <div class="text-lg font-semibold tabular-nums">{{ overview.offline }}</div>
          </div>
        </section>
      </button>

      <!-- 网络 -->
      <button
        type="button"
        class="nezha-card group flex cursor-pointer items-center px-6 py-3 text-left transition-all hover:ring-2 hover:ring-purple-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:ring-purple-600"
        :class="networkSort ? 'ring-2 ring-purple-500 dark:ring-purple-600' : ''"
        @click="toggleNetworkSort"
      >
        <section class="flex w-full flex-col gap-1">
          <p class="text-sm font-medium md:text-base">网络</p>
          <div class="flex flex-row flex-wrap items-start gap-x-1.5 gap-y-0.5 tabular-nums">
            <p class="whitespace-nowrap text-[12px] font-medium text-blue-800 dark:text-blue-400">
              ↑{{ formatBytes(overview.txTotal) }}
            </p>
            <p
              class="whitespace-nowrap text-[12px] font-medium text-purple-800 dark:text-purple-400"
            >
              ↓{{ formatBytes(overview.rxTotal) }}
            </p>
          </div>
          <div class="flex flex-row flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <p class="flex items-center whitespace-nowrap text-[11px] font-semibold">
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                class="mr-0.5 size-3 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm-.75-4.75a.75.75 0 0 0 1.5 0V8.66l1.95 2.1a.75.75 0 1 0 1.1-1.02l-3.25-3.5a.75.75 0 0 0-1.1 0L6.2 9.74a.75.75 0 1 0 1.1 1.02l1.95-2.1v4.59Z"
                  clip-rule="evenodd"
                />
              </svg>
              {{ formatRateMbps(overview.txRate) }}
            </p>
            <p class="flex items-center whitespace-nowrap text-[11px] font-semibold">
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                class="mr-0.5 size-3 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-11.25a.75.75 0 0 0-1.5 0v4.59L7.3 9.24a.75.75 0 0 0-1.1 1.02l3.25 3.5a.75.75 0 0 0 1.1 0l3.25-3.5a.75.75 0 1 0-1.1-1.02l-1.95 2.1V6.75Z"
                  clip-rule="evenodd"
                />
              </svg>
              {{ formatRateMbps(overview.rxRate) }}
            </p>
          </div>
        </section>
      </button>
    </section>

    <!-- 1:1 复刻 nezha-dash 蓝色视图切换钮 + Switch 胶囊标签栏 -->
    <section v-if="nodes.length" class="flex w-full items-center gap-2 overflow-hidden">
      <button
        type="button"
        class="flex cursor-pointer items-center justify-center rounded-[50px] p-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :class="
          inlineMode
            ? 'bg-blue-600 text-white dark:bg-blue-100 dark:text-blue-600'
            : 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-100'
        "
        :aria-pressed="inlineMode"
        :title="inlineMode ? '切换双列卡片视图' : '切换单列宽屏视图'"
        aria-label="切换卡片排列方式"
        @click="toggleInlineMode"
      >
        <svg viewBox="0 0 20 20" fill="currentColor" class="size-[13px]" aria-hidden="true">
          <path
            d="M14 17h2.75A2.25 2.25 0 0 0 19 14.75v-9.5A2.25 2.25 0 0 0 16.75 3H14v14ZM12.5 3h-5v14h5V3ZM3.25 3H6v14H3.25A2.25 2.25 0 0 1 1 14.75v-9.5A2.25 2.25 0 0 1 3.25 3Z"
          />
        </svg>
      </button>

      <div
        v-if="regionTabs.length > 1"
        class="filter-rail flex max-w-full items-center overflow-x-auto rounded-[50px]"
        role="tablist"
        aria-label="按地区筛选"
      >
        <div
          class="relative flex items-center gap-1 rounded-[50px] bg-stone-100 p-[3px] dark:bg-stone-800"
        >
          <button
            v-for="tab in regionTabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="regionFilter === tab.id"
            class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-3xl px-2.5 py-[6px] text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="
              regionFilter === tab.id
                ? 'bg-white text-stone-950 shadow-sm dark:bg-stone-700 dark:text-stone-50'
                : 'text-stone-400 hover:text-stone-950 dark:text-stone-500 dark:hover:text-stone-50'
            "
            @click="regionFilter = tab.id"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.count != null"
              class="rounded-full bg-muted px-1.5 text-[11px] font-medium"
            >
              {{ tab.count }}
            </span>
          </button>
        </div>
      </div>
    </section>

    <!-- 节点卡片网格（1:1 复刻 nezha-dash gap-2 双列网格，支持单列切换与 SortableJS 拖拽排序） -->
    <div
      id="node-grid"
      ref="grid"
      class="grid grid-cols-1 gap-2"
      :class="inlineMode ? '' : 'md:grid-cols-2'"
      aria-live="polite"
    >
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
      class="nezha-card flex flex-col items-center justify-center px-6 py-12 text-center"
    >
      <strong class="text-sm font-medium text-foreground">没有符合条件的节点</strong>
      <span class="mt-1 text-sm text-muted-foreground">请尝试调整搜索词或切换筛选条件</span>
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

/* 原位置留下清晰占位，提示松手后卡片会落在这里 */
#node-grid :deep(.node-card-ghost) {
  background: hsl(var(--muted));
  box-shadow: inset 0 0 0 1.5px rgb(34 197 94 / 0.55);
}
#node-grid :deep(.node-card-ghost > *) {
  visibility: hidden;
}

/* 跟随指针的副本：无过渡、轻微抬起 */
:global(.node-card-drag) {
  cursor: grabbing !important;
  opacity: 1 !important;
  transition: none !important;
  background: hsl(var(--card)) !important;
  border-radius: var(--radius);
  box-shadow: 0 18px 38px -10px rgb(0 0 0 / 0.35);
}
:global(body:has(.node-card-drag)) {
  cursor: grabbing;
  user-select: none;
}
</style>
