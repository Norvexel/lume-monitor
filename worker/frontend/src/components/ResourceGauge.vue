<script setup lang="ts">
import { computed } from "vue";
import { clamp } from "../domain/format";

const props = withDefaults(
  defineProps<{
    label: string;
    shortLabel: string;
    value?: number | null;
    warning?: number;
    critical?: number;
  }>(),
  { warning: 70, critical: 90 },
);

const value = computed(() => clamp(props.value, 0, 100));

// 与 nezha-dash ServerUsageBar.tsx 完全一致：> 90 红，> 70 橙，其余绿
const barClass = computed(() => {
  if (value.value > props.critical) return "bg-red-500";
  if (value.value > props.warning) return "bg-orange-400";
  return "bg-green-500";
});
</script>

<template>
  <div
    class="flex min-w-0 flex-col gap-0.5"
    role="progressbar"
    :aria-label="`${label} ${value.toFixed(1)}%`"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="value.toFixed(1)"
  >
    <p class="text-xs leading-tight text-muted-foreground">{{ shortLabel }}</p>
    <div class="flex items-center text-xs font-semibold leading-tight tabular-nums text-foreground">
      {{ value.toFixed(1) }}%
    </div>
    <div class="mt-0.5 h-[3px] w-full overflow-hidden rounded-sm bg-secondary">
      <div
        class="h-full rounded-sm transition-all"
        :class="barClass"
        :style="{ width: `${value}%` }"
      ></div>
    </div>
  </div>
</template>
