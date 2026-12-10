<script setup lang="ts">
defineProps<{
  name: "refresh" | "search" | "sun" | "moon" | "chevron" | "alert";
}>();
</script>
<template>
  <svg v-if="name === 'refresh'" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 4v5h5M4 13a8.1 8.1 0 0 0 15.5 2M20 20v-5h-5" />
  </svg>
  <svg v-else-if="name === 'sun'" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path
      d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
    />
  </svg>
  <svg v-else-if="name === 'moon'" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
  <svg v-else-if="name === 'search'" viewBox="0 0 24 24" aria-hidden="true" fill="none">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
  <svg v-else-if="name === 'chevron'" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m9 18 6-6-6-6" />
  </svg>
  <svg v-else-if="name === 'alert'" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 9v4M12 17h.01" />
    <path
      d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
    />
  </svg>
</template>

<style scoped>
/* :where() 保持零特异性，调用方的 h-4 w-4 等 Tailwind 类可以覆盖尺寸 */
:where(svg) {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.9;
}
</style>
