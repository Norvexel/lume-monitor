<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { createDashboardApi } from "./services/dashboardApi";
import { DEMO_MODE } from "./runtime";
import { useDashboard } from "./composables/useDashboard";
import { usePreferences } from "./composables/usePreferences";
import { useTheme } from "./composables/useTheme";
import { useToast } from "./composables/useToast";
import { displayNodes } from "./domain/nodes";
import LoadingView from "./components/LoadingView.vue";
import AuthView from "./components/AuthView.vue";
import DashboardHeader from "./components/DashboardHeader.vue";
import FleetView from "./components/FleetView.vue";
import NodeDetail from "./components/NodeDetail.vue";

const { toast, notify } = useToast();
const { layout, save, pruneNodes } = usePreferences();
const { theme, toggleTheme } = useTheme();
const {
  latest,
  fleetHistory,
  detailHistory,
  view,
  selectedId,
  hours,
  refreshing,
  detailLoading,
  detailError,
  openNode,
  closeNode,
  setHours,
  refresh,
  logout,
} = useDashboard(createDashboardApi(DEMO_MODE), notify);

watch(
  () => latest.value?.catalog.known_node_ids,
  (ids) => {
    if (Array.isArray(ids)) pruneNodes(ids);
  },
);

const search = ref("");
const nodes = computed(() => displayNodes(latest.value, layout.value));
const selected = computed(() => nodes.value.find((node) => node.id === selectedId.value));
const currentYear = new Date().getFullYear();

function reorder(order: string[]) {
  if (!save({ order })) notify("排序已调整，但浏览器存储不可用，刷新后将恢复默认顺序。", true);
}
</script>

<template>
  <div
    class="flex min-h-screen w-full flex-col bg-background font-sans text-foreground antialiased"
  >
    <!-- 视图路由 -->
    <LoadingView v-if="view === 'loading'" />
    <AuthView v-else-if="view === 'auth'" @notify="notify" />

    <div v-else id="dashboard-view" class="flex min-h-screen flex-1 flex-col bg-background">
      <DashboardHeader
        v-model:search="search"
        :show-search="!selected"
        :refreshed-at="latest?.server_time"
        :refreshing="refreshing"
        :demo="DEMO_MODE"
        :theme="theme"
        @home="closeNode"
        @refresh="refresh"
        @theme="toggleTheme"
        @logout="logout"
      />

      <main
        class="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 pb-8 pt-2 md:gap-6 md:px-10"
      >
        <!-- 演示模式提示栏 -->
        <aside
          v-if="DEMO_MODE"
          id="demo-notice"
          class="nezha-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[13px] text-muted-foreground"
          aria-label="演示说明"
        >
          <span>公开演示环境（虚构数据），点击任意节点卡片查看完整历史图表或切换深浅主题。</span>
          <a
            class="shrink-0 font-medium text-foreground underline decoration-yellow-500 decoration-2 underline-offset-2 transition-colors hover:decoration-yellow-600"
            href="https://github.com/Norvexel/lume-monitor/blob/main/docs/guide.md"
            target="_blank"
            rel="noreferrer"
          >
            部署自己的 Lume →
          </a>
        </aside>

        <!-- 节点概览与卡片视图 -->
        <FleetView
          v-show="!selected"
          :nodes="nodes"
          :history="fleetHistory"
          :now="latest?.server_time ?? 0"
          :search="search"
          @open="openNode"
          @reorder="reorder"
        />

        <!-- 节点详情视图 -->
        <NodeDetail
          v-if="selected"
          :node="selected"
          :history="detailHistory"
          :hours="hours"
          :theme="theme"
          :loading="detailLoading"
          :error="detailError"
          @back="closeNode"
          @range="setHours"
        />
      </main>

      <!-- nezha-dash 风格极简页脚 -->
      <footer
        class="mx-auto flex w-full max-w-5xl items-center justify-between px-4 pb-8 pt-2 text-[13px] font-light tracking-tight text-neutral-600/60 dark:text-neutral-300/50 md:px-10"
      >
        <section class="flex flex-col">
          <p class="mt-2 flex gap-1">
            代码开源在
            <a
              href="https://github.com/Norvexel/lume-monitor"
              target="_blank"
              rel="noreferrer"
              class="cursor-pointer font-normal underline decoration-yellow-500 decoration-2 underline-offset-2 transition-colors hover:decoration-yellow-600 dark:decoration-yellow-500/60 dark:hover:decoration-yellow-500/80"
            >
              GitHub
            </a>
          </p>
          <p class="mt-1">© {{ currentYear }} Lume Monitor</p>
        </section>
      </footer>
    </div>

    <!-- 全局 Floating Toast 提示 -->
    <div
      v-if="toast.message"
      id="toast"
      class="nezha-card fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 text-sm"
      :class="toast.error ? 'text-status-bad' : 'text-popover-foreground'"
      role="status"
      aria-live="polite"
    >
      <span>{{ toast.message }}</span>
    </div>
  </div>
</template>
