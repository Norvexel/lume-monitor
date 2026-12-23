<script setup lang="ts">
import { type HTMLAttributes } from "vue";
import { cn } from "../../../lib/utils";
const props = defineProps<{ class?: HTMLAttributes["class"] }>();
</script>
<template>
  <!-- 1:1 复刻 nezha-dash Card 样式 -->
  <div
    :class="
      cn(
        'nezha-card flex flex-col gap-4 rounded-lg bg-card py-4 text-card-foreground sm:gap-5 sm:py-5',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
