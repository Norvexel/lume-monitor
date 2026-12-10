<script setup lang="ts">
import { computed } from "vue";
import type { NodeSnapshot, Theme } from "../types";
import AppIcon from "./AppIcon.vue";
import BrandLockup from "./BrandLockup.vue";
import { formatTime } from "../domain/format";
import { displayProbeLabel, withoutRegionSuffix } from "../domain/probes";
import { Button } from "./ui/button";

const props = defineProps<{
  refreshedAt?: number;
  refreshing: boolean;
  demo: boolean;
  theme: Theme;
  /** 只在节点列表显示搜索框与舰队摘要 */
  showSearch: boolean;
  nodes?: NodeSnapshot[];
}>();

const search = defineModel<string>("search", { default: "" });
const emit = defineEmits<{ refresh: []; theme: []; logout: []; openNode: [id: string] }>();

const fleetStats = computed(() => {
  const list = props.nodes ?? [];
  const total = list.length;
  const online = list.filter((node) => node.online && !node.data_error).length;
  let alertNode: { id: string; name: string; probeLabel: string; loss: number } | null = null;
  for (const node of list) {
    if (!node.online || node.data_error) continue;
    for (const probe of node.probes ?? []) {
      const loss = Number(probe.packet_loss_percent ?? 0);
      if (loss > 0 && (!alertNode || loss > alertNode.loss)) {
        alertNode = {
          id: node.id,
          name: withoutRegionSuffix(node.label),
          probeLabel: displayProbeLabel(probe),
          loss: Math.round(loss),
        };
      }
    }
  }
  return { total, online, alertNode };
});
</script>

<template>
  <header class="sticky top-0 z-40 w-full border-b bg-background/90 backdrop-blur-md">
    <div class="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
      <div class="mr-auto flex min-w-0 items-center gap-3">
        <BrandLockup
          class="shrink-0"
          brand="Lume"
          :tagline="demo && !fleetStats.total ? '公开演示' : undefined"
        />

        <!-- 舰队实时摘要：仅在首页列表且宽屏时展示 -->
        <div
          v-if="showSearch && fleetStats.total"
          class="hidden items-center gap-3 text-[13px] text-muted-foreground md:flex"
        >
          <span class="tabular-nums">
            在线
            <strong class="font-semibold text-foreground"
              >{{ fleetStats.online }} / {{ fleetStats.total }}</strong
            >
          </span>
          <button
            v-if="fleetStats.alertNode"
            type="button"
            class="hidden max-w-[260px] items-center gap-1.5 rounded-[7px] bg-status-bad/15 px-2.5 py-1 text-[12px] font-semibold text-status-bad transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
            @click="emit('openNode', fleetStats.alertNode.id)"
          >
            <AppIcon name="alert" class="h-3.5 w-3.5 shrink-0" />
            <span class="truncate">
              {{ fleetStats.alertNode.name }} {{ fleetStats.alertNode.probeLabel }}丢包
              {{ fleetStats.alertNode.loss }}%
            </span>
          </button>
        </div>
      </div>

      <span id="last-refresh" class="mr-1 hidden text-[12.5px] text-faint xl:inline-block">
        {{ refreshedAt ? `${formatTime(refreshedAt)} 更新` : "尚未刷新" }}
      </span>

      <label
        v-if="showSearch"
        class="relative mr-1 hidden h-[34px] w-48 rounded-[8px] border border-input bg-sheet sm:block lg:w-52"
      >
        <AppIcon
          name="search"
          class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint"
        />
        <input
          id="node-search"
          v-model="search"
          type="search"
          placeholder="搜索节点或地区…"
          aria-label="搜索节点名称、地区"
          autocomplete="off"
          class="h-full w-full min-w-0 rounded-[8px] bg-transparent pl-8 pr-2.5 text-[13px] outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <Button
        id="refresh-button"
        variant="ghost"
        size="icon-sm"
        class="h-[34px] w-[34px] rounded-[8px] border border-input bg-sheet text-muted-foreground hover:bg-sheet-alt hover:text-foreground"
        :disabled="refreshing"
        aria-label="立即刷新"
        title="立即刷新"
        @click="emit('refresh')"
      >
        <AppIcon name="refresh" :class="{ 'animate-spin': refreshing }" />
      </Button>

      <Button
        id="theme-button"
        variant="ghost"
        size="icon-sm"
        class="h-[34px] w-[34px] rounded-[8px] border border-input bg-sheet text-muted-foreground hover:bg-sheet-alt hover:text-foreground"
        type="button"
        aria-label="切换深浅色主题"
        :title="theme === 'dark' ? '切换浅色主题' : '切换深色主题'"
        @click="emit('theme')"
      >
        <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" />
      </Button>

      <a
        v-if="demo"
        class="inline-flex h-[34px] items-center justify-center rounded-[8px] border border-input bg-sheet px-2.5 text-[12.5px] font-medium text-muted-foreground transition-colors hover:bg-sheet-alt hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        href="https://github.com/Norvexel/lume-monitor"
        target="_blank"
        rel="noreferrer"
      >
        GitHub
      </a>

      <Button
        v-if="!demo"
        id="logout-button"
        variant="ghost"
        size="sm"
        class="h-[34px] rounded-[8px] border border-input bg-sheet px-2.5 text-[12.5px] text-muted-foreground hover:bg-sheet-alt hover:text-foreground"
        type="button"
        @click="emit('logout')"
      >
        退出
      </Button>
    </div>
  </header>
</template>
