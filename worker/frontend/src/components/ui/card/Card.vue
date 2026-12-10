<script setup lang="ts">
import { type HTMLAttributes } from "vue";
import { cn } from "../../../lib/utils";
const props = defineProps<{ class?: HTMLAttributes["class"] }>();
</script>
<template>
  <!-- 纸墨实色面板：浅色暖纸白、深色黑曜面板，手机上内边距与间距收紧 -->
  <div
    :class="
      cn(
        'surface-sheet flex flex-col gap-4 rounded-[13px] py-4 text-card-foreground sm:gap-5 sm:py-6',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
