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
    compact?: boolean;
  }>(),
  { warning: 75, critical: 90, compact: false },
);

const value = computed(() => clamp(props.value, 0, 100));

const barClass = computed(() => {
  if (value.value >= props.critical) return "bg-status-bad";
  if (value.value >= props.warning) return "bg-status-warn";
  return "bg-brand";
});

const valueClass = computed(() => {
  if (value.value >= props.critical) return "text-status-bad";
  if (value.value >= props.warning) return "text-status-warn";
  return "text-foreground";
});
</script>

<template>
  <div
    class="flex min-w-0 flex-col gap-1"
    role="progressbar"
    :aria-label="`${label} ${value.toFixed(1)}%`"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="value.toFixed(1)"
  >
    <div class="flex items-baseline gap-1 text-[12px] leading-none tabular-nums">
      <span class="text-[11px] text-faint" :class="compact ? 'md:hidden' : ''">
        {{ shortLabel }}
      </span>
      <span class="font-semibold" :class="valueClass">{{ value.toFixed(0) }}%</span>
    </div>
    <div class="h-[4px] overflow-hidden rounded-full bg-track">
      <div class="h-full rounded-full" :class="barClass" :style="{ width: `${value}%` }"></div>
    </div>
  </div>
</template>
