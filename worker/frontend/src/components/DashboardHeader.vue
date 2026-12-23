<script setup lang="ts">
import type { Theme } from "../types";
import AppIcon from "./AppIcon.vue";
import BrandLockup from "./BrandLockup.vue";
import { formatTime } from "../domain/format";
import { Button } from "./ui/button";

defineProps<{
  refreshedAt?: number;
  refreshing: boolean;
  demo: boolean;
  theme: Theme;
  /** 只在节点列表显示搜索框 */
  showSearch: boolean;
}>();

const search = defineModel<string>("search", { default: "" });
const emit = defineEmits<{ home: []; refresh: []; theme: []; logout: [] }>();
</script>

<template>
  <header class="sticky top-0 z-40 w-full bg-background/85 backdrop-blur-md">
    <div
      class="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 pb-3 pt-4 md:px-10 md:pt-8"
    >
      <button
        type="button"
        class="flex min-w-0 cursor-pointer items-center text-base font-medium transition-opacity duration-300 hover:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        @click="emit('home')"
      >
        <BrandLockup
          class="shrink-0"
          brand="Lume"
          :tagline="demo ? '公开演示' : '简单美观的仪表板'"
        />
      </button>

      <div class="flex items-center gap-2">
        <span
          id="last-refresh"
          class="mr-1 hidden text-xs font-medium tabular-nums opacity-40 lg:inline-block"
        >
          {{ refreshedAt ? `${formatTime(refreshedAt)} 更新` : "尚未刷新" }}
        </span>

        <label
          v-if="showSearch"
          class="relative hidden h-8 w-44 rounded-full border border-input bg-white transition-colors focus-within:ring-1 focus-within:ring-ring dark:bg-black sm:block lg:w-52"
        >
          <AppIcon
            name="search"
            class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50"
          />
          <input
            id="node-search"
            v-model="search"
            type="search"
            placeholder="搜索节点或地区…"
            aria-label="搜索节点名称、地区"
            autocomplete="off"
            class="h-full w-full min-w-0 rounded-full bg-transparent pl-8 pr-3 text-xs outline-none placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>

        <Button
          id="refresh-button"
          variant="outline"
          size="icon-sm"
          class="h-8 w-8 cursor-pointer rounded-full bg-white px-[9px] hover:bg-accent/50 dark:bg-black dark:hover:bg-accent/50"
          :disabled="refreshing"
          aria-label="立即刷新"
          title="立即刷新"
          @click="emit('refresh')"
        >
          <AppIcon name="refresh" class="h-4 w-4" :class="{ 'animate-spin': refreshing }" />
        </Button>

        <Button
          id="theme-button"
          variant="outline"
          size="icon-sm"
          class="h-8 w-8 cursor-pointer rounded-full bg-white px-[9px] hover:bg-accent/50 dark:bg-black dark:hover:bg-accent/50"
          type="button"
          aria-label="切换深浅色主题"
          :title="theme === 'dark' ? '切换浅色主题' : '切换深色主题'"
          @click="emit('theme')"
        >
          <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" class="h-4 w-4" />
        </Button>

        <a
          v-if="demo"
          class="inline-flex h-8 items-center justify-center rounded-full border border-input bg-white px-3 text-xs font-medium transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-black dark:hover:bg-accent/50"
          href="https://github.com/Norvexel/lume-monitor"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>

        <Button
          v-if="!demo"
          id="logout-button"
          variant="outline"
          size="sm"
          class="h-8 cursor-pointer rounded-full bg-white px-3 text-xs font-medium hover:bg-accent/50 dark:bg-black dark:hover:bg-accent/50"
          type="button"
          @click="emit('logout')"
        >
          退出
        </Button>
      </div>
    </div>
  </header>
</template>
