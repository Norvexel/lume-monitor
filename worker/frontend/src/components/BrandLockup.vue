<script setup lang="ts">
import markUrl from "../assets/lume-mark.svg?no-inline";

defineProps<{ brand: string; tagline?: string }>();
</script>

<template>
  <div class="brand-lockup">
    <img class="lume-mark" :src="markUrl" width="24" height="24" alt="" aria-hidden="true" />
    <strong data-dashboard-brand class="brand-name">{{ brand }}</strong>
    <template v-if="tagline">
      <span class="brand-divider hidden md:block" aria-hidden="true"></span>
      <span class="brand-tagline hidden md:block">{{ tagline }}</span>
    </template>
  </div>
</template>

<style scoped>
.brand-lockup {
  display: flex;
  align-items: center;
  min-width: 0;
}
.lume-mark {
  display: block;
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  margin-right: 6px;
}
.brand-name {
  font-size: 16px;
  font-weight: 500;
  line-height: 1;
}
.brand-divider {
  width: 1px;
  height: 16px;
  margin: 0 8px;
  background-color: hsl(var(--border));
}
.brand-tagline {
  font-size: 14px;
  font-weight: 500;
  opacity: 0.4;
  line-height: 1;
}
</style>
