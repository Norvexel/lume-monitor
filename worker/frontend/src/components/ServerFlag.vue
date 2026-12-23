<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ code: string }>();
const cc = computed(() => props.code.trim().toUpperCase());

const SUPPORTED = new Set([
  "US",
  "JP",
  "DE",
  "SG",
  "HK",
  "TW",
  "KR",
  "GB",
  "NL",
  "FR",
  "CA",
  "AU",
  "CN",
  "RU",
  "CH",
  "LU",
  "SE",
  "FI",
  "MY",
  "IN",
  "VN",
  "TH",
  "TR",
  "IE",
  "IT",
  "ES",
  "PL",
  "BR",
  "AT",
  "NO",
]);

const hasSvg = computed(() => SUPPORTED.has(cc.value));
</script>

<template>
  <span
    v-if="cc"
    class="inline-flex shrink-0 items-center justify-center"
    :title="cc"
    aria-hidden="true"
  >
    <!-- 4:3 高清矢量国旗（在 Windows / macOS / iOS 上均可稳定渲染，零外链） -->
    <svg
      v-if="hasSvg"
      viewBox="0 0 24 18"
      class="block h-[12px] w-[16px] overflow-hidden rounded-[2px] ring-1 ring-black/10 dark:ring-white/10"
      focusable="false"
    >
      <!-- US 美国 -->
      <template v-if="cc === 'US'">
        <rect width="24" height="18" fill="#ffffff" />
        <rect y="0" width="24" height="1.4" fill="#b22234" />
        <rect y="2.8" width="24" height="1.4" fill="#b22234" />
        <rect y="5.6" width="24" height="1.4" fill="#b22234" />
        <rect y="8.4" width="24" height="1.4" fill="#b22234" />
        <rect y="11.2" width="24" height="1.4" fill="#b22234" />
        <rect y="14" width="24" height="1.4" fill="#b22234" />
        <rect y="16.6" width="24" height="1.4" fill="#b22234" />
        <rect width="10.8" height="9.8" fill="#3c3b6e" />
        <g fill="#ffffff">
          <circle cx="2" cy="2" r="0.6" />
          <circle cx="4.6" cy="2" r="0.6" />
          <circle cx="7.2" cy="2" r="0.6" />
          <circle cx="9.2" cy="2" r="0.6" />
          <circle cx="3.3" cy="3.8" r="0.6" />
          <circle cx="5.9" cy="3.8" r="0.6" />
          <circle cx="8.3" cy="3.8" r="0.6" />
          <circle cx="2" cy="5.6" r="0.6" />
          <circle cx="4.6" cy="5.6" r="0.6" />
          <circle cx="7.2" cy="5.6" r="0.6" />
          <circle cx="9.2" cy="5.6" r="0.6" />
          <circle cx="3.3" cy="7.4" r="0.6" />
          <circle cx="5.9" cy="7.4" r="0.6" />
          <circle cx="8.3" cy="7.4" r="0.6" />
        </g>
      </template>

      <!-- JP 日本 -->
      <template v-else-if="cc === 'JP'">
        <rect width="24" height="18" fill="#ffffff" />
        <circle cx="12" cy="9" r="5" fill="#bc002d" />
      </template>

      <!-- DE 德国 -->
      <template v-else-if="cc === 'DE'">
        <rect width="24" height="6" fill="#000000" />
        <rect y="6" width="24" height="6" fill="#dd0000" />
        <rect y="12" width="24" height="6" fill="#ffce00" />
      </template>

      <!-- SG 新加坡 -->
      <template v-else-if="cc === 'SG'">
        <rect width="24" height="9" fill="#ef3340" />
        <rect y="9" width="24" height="9" fill="#ffffff" />
        <circle cx="6.2" cy="4.5" r="3" fill="#ffffff" />
        <circle cx="7.4" cy="4.5" r="2.6" fill="#ef3340" />
        <g fill="#ffffff">
          <circle cx="9.6" cy="3" r="0.55" />
          <circle cx="11.2" cy="4.1" r="0.55" />
          <circle cx="10.6" cy="5.9" r="0.55" />
          <circle cx="8.6" cy="5.9" r="0.55" />
          <circle cx="8" cy="4.1" r="0.55" />
        </g>
      </template>

      <!-- HK 香港 -->
      <template v-else-if="cc === 'HK'">
        <rect width="24" height="18" fill="#de2910" />
        <g fill="#ffffff" transform="translate(12 9)">
          <ellipse cx="0" cy="-3.2" rx="1.3" ry="2.6" />
          <ellipse cx="0" cy="-3.2" rx="1.3" ry="2.6" transform="rotate(72)" />
          <ellipse cx="0" cy="-3.2" rx="1.3" ry="2.6" transform="rotate(144)" />
          <ellipse cx="0" cy="-3.2" rx="1.3" ry="2.6" transform="rotate(216)" />
          <ellipse cx="0" cy="-3.2" rx="1.3" ry="2.6" transform="rotate(288)" />
        </g>
      </template>

      <!-- TW 台湾 -->
      <template v-else-if="cc === 'TW'">
        <rect width="24" height="18" fill="#fe0000" />
        <rect width="12" height="9" fill="#000095" />
        <circle cx="6" cy="4.5" r="2.3" fill="#ffffff" />
        <circle cx="6" cy="4.5" r="1.5" fill="#000095" />
        <circle cx="6" cy="4.5" r="1.1" fill="#ffffff" />
      </template>

      <!-- KR 韩国 -->
      <template v-else-if="cc === 'KR'">
        <rect width="24" height="18" fill="#ffffff" />
        <path d="M12 5a4 4 0 0 1 0 8 2 2 0 0 1 0-4 2 2 0 0 0 0-4Z" fill="#cd2e3a" />
        <path d="M12 13a4 4 0 0 1 0-8 2 2 0 0 1 0 4 2 2 0 0 0 0 4Z" fill="#0047a0" />
        <g stroke="#111111" stroke-width="1.1">
          <line x1="3.5" y1="5.5" x2="6.5" y2="2.5" />
          <line x1="17.5" y1="2.5" x2="20.5" y2="5.5" />
          <line x1="3.5" y1="12.5" x2="6.5" y2="15.5" />
          <line x1="17.5" y1="15.5" x2="20.5" y2="12.5" />
        </g>
      </template>

      <!-- GB 英国 -->
      <template v-else-if="cc === 'GB'">
        <rect width="24" height="18" fill="#012169" />
        <path d="M0 0L24 18M24 0L0 18" stroke="#ffffff" stroke-width="3.2" />
        <path d="M0 0L24 18M24 0L0 18" stroke="#c8102e" stroke-width="1.6" />
        <path d="M12 0V18M0 9H24" stroke="#ffffff" stroke-width="5" />
        <path d="M12 0V18M0 9H24" stroke="#c8102e" stroke-width="3" />
      </template>

      <!-- NL 荷兰 -->
      <template v-else-if="cc === 'NL'">
        <rect width="24" height="6" fill="#ae1c28" />
        <rect y="6" width="24" height="6" fill="#ffffff" />
        <rect y="12" width="24" height="6" fill="#21468b" />
      </template>

      <!-- FR 法国 -->
      <template v-else-if="cc === 'FR'">
        <rect width="8" height="18" fill="#002395" />
        <rect x="8" width="8" height="18" fill="#ffffff" />
        <rect x="16" width="8" height="18" fill="#ed2939" />
      </template>

      <!-- CA 加拿大 -->
      <template v-else-if="cc === 'CA'">
        <rect width="6" height="18" fill="#ff0000" />
        <rect x="6" width="12" height="18" fill="#ffffff" />
        <rect x="18" width="6" height="18" fill="#ff0000" />
        <path
          d="M12 4.5l1.3 2.8 2.2-.8-.9 2.4 1.9 1.2-2.6.8.3 1.7-2.2-1-2.2 1 .3-1.7-2.6-.8 1.9-1.2-.9-2.4 2.2.8Z"
          fill="#ff0000"
        />
      </template>

      <!-- AU 澳大利亚 -->
      <template v-else-if="cc === 'AU'">
        <rect width="24" height="18" fill="#00008b" />
        <rect width="11" height="8" fill="#012169" />
        <path d="M5.5 0V8M0 4H11" stroke="#ffffff" stroke-width="2.4" />
        <path d="M5.5 0V8M0 4H11" stroke="#c8102e" stroke-width="1.3" />
        <g fill="#ffffff">
          <circle cx="5.5" cy="13" r="1.4" />
          <circle cx="17.5" cy="4.5" r="0.9" />
          <circle cx="20.5" cy="7.5" r="0.9" />
          <circle cx="15" cy="8.5" r="0.9" />
          <circle cx="18" cy="13.5" r="1" />
        </g>
      </template>

      <!-- CN 中国 -->
      <template v-else-if="cc === 'CN'">
        <rect width="24" height="18" fill="#de2910" />
        <polygon
          points="5,2.4 5.9,5 8.6,5 6.4,6.6 7.2,9.2 5,7.6 2.8,9.2 3.6,6.6 1.4,5 4.1,5"
          fill="#ffde00"
        />
        <g fill="#ffde00">
          <circle cx="10.2" cy="2.6" r="0.65" />
          <circle cx="11.4" cy="4.4" r="0.65" />
          <circle cx="11.4" cy="6.8" r="0.65" />
          <circle cx="10.2" cy="8.6" r="0.65" />
        </g>
      </template>

      <!-- RU 俄罗斯 -->
      <template v-else-if="cc === 'RU'">
        <rect width="24" height="6" fill="#ffffff" />
        <rect y="6" width="24" height="6" fill="#0039a6" />
        <rect y="12" width="24" height="6" fill="#d52b1e" />
      </template>

      <!-- CH 瑞士 -->
      <template v-else-if="cc === 'CH'">
        <rect width="24" height="18" fill="#d52b1e" />
        <rect x="10.2" y="4" width="3.6" height="10" fill="#ffffff" />
        <rect x="7" y="7.2" width="10" height="3.6" fill="#ffffff" />
      </template>

      <!-- LU 卢森堡 -->
      <template v-else-if="cc === 'LU'">
        <rect width="24" height="6" fill="#ed2939" />
        <rect y="6" width="24" height="6" fill="#ffffff" />
        <rect y="12" width="24" height="6" fill="#00a1de" />
      </template>

      <!-- SE 瑞典 -->
      <template v-else-if="cc === 'SE'">
        <rect width="24" height="18" fill="#006aa7" />
        <rect x="7" width="3.4" height="18" fill="#fecc00" />
        <rect y="7.3" width="24" height="3.4" fill="#fecc00" />
      </template>

      <!-- FI 芬兰 -->
      <template v-else-if="cc === 'FI'">
        <rect width="24" height="18" fill="#ffffff" />
        <rect x="7" width="3.6" height="18" fill="#003580" />
        <rect y="7.2" width="24" height="3.6" fill="#003580" />
      </template>

      <!-- MY 马来西亚 -->
      <template v-else-if="cc === 'MY'">
        <rect width="24" height="18" fill="#ffffff" />
        <rect y="0" width="24" height="1.5" fill="#cc0001" />
        <rect y="3" width="24" height="1.5" fill="#cc0001" />
        <rect y="6" width="24" height="1.5" fill="#cc0001" />
        <rect y="9" width="24" height="1.5" fill="#cc0001" />
        <rect y="12" width="24" height="1.5" fill="#cc0001" />
        <rect y="15" width="24" height="1.5" fill="#cc0001" />
        <rect width="12" height="9.5" fill="#010066" />
        <circle cx="5.2" cy="4.7" r="2.6" fill="#ffcc00" />
        <circle cx="6.2" cy="4.7" r="2.2" fill="#010066" />
        <circle cx="8.8" cy="4.7" r="1.3" fill="#ffcc00" />
      </template>

      <!-- IN 印度 -->
      <template v-else-if="cc === 'IN'">
        <rect width="24" height="6" fill="#ff9933" />
        <rect y="6" width="24" height="6" fill="#ffffff" />
        <rect y="12" width="24" height="6" fill="#138808" />
        <circle cx="12" cy="9" r="2" fill="none" stroke="#000080" stroke-width="0.9" />
      </template>

      <!-- VN 越南 -->
      <template v-else-if="cc === 'VN'">
        <rect width="24" height="18" fill="#da251d" />
        <polygon
          points="12,4.2 13.2,7.8 17,7.8 13.9,10 15.1,13.6 12,11.4 8.9,13.6 10.1,10 7,7.8 10.8,7.8"
          fill="#ffff00"
        />
      </template>

      <!-- TH 泰国 -->
      <template v-else-if="cc === 'TH'">
        <rect width="24" height="3" fill="#a51931" />
        <rect y="3" width="24" height="3" fill="#f4f5f8" />
        <rect y="6" width="24" height="6" fill="#2d2a4a" />
        <rect y="12" width="24" height="3" fill="#f4f5f8" />
        <rect y="15" width="24" height="3" fill="#a51931" />
      </template>

      <!-- TR 土耳其 -->
      <template v-else-if="cc === 'TR'">
        <rect width="24" height="18" fill="#e30a17" />
        <circle cx="9.5" cy="9" r="4.2" fill="#ffffff" />
        <circle cx="10.7" cy="9" r="3.4" fill="#e30a17" />
        <circle cx="14.5" cy="9" r="1.4" fill="#ffffff" />
      </template>

      <!-- IE 爱尔兰 -->
      <template v-else-if="cc === 'IE'">
        <rect width="8" height="18" fill="#169b62" />
        <rect x="8" width="8" height="18" fill="#ffffff" />
        <rect x="16" width="8" height="18" fill="#ff883e" />
      </template>

      <!-- IT 意大利 -->
      <template v-else-if="cc === 'IT'">
        <rect width="8" height="18" fill="#009246" />
        <rect x="8" width="8" height="18" fill="#ffffff" />
        <rect x="16" width="8" height="18" fill="#ce2b37" />
      </template>

      <!-- ES 西班牙 -->
      <template v-else-if="cc === 'ES'">
        <rect width="24" height="4.5" fill="#aa151b" />
        <rect y="4.5" width="24" height="9" fill="#f1bf00" />
        <rect y="13.5" width="24" height="4.5" fill="#aa151b" />
      </template>

      <!-- PL 波兰 -->
      <template v-else-if="cc === 'PL'">
        <rect width="24" height="9" fill="#ffffff" />
        <rect y="9" width="24" height="9" fill="#dc143c" />
      </template>

      <!-- BR 巴西 -->
      <template v-else-if="cc === 'BR'">
        <rect width="24" height="18" fill="#009b3a" />
        <polygon points="12,2.5 21,9 12,15.5 3,9" fill="#fedf00" />
        <circle cx="12" cy="9" r="3.2" fill="#002776" />
      </template>

      <!-- AT 奥地利 -->
      <template v-else-if="cc === 'AT'">
        <rect width="24" height="6" fill="#ed2939" />
        <rect y="6" width="24" height="6" fill="#ffffff" />
        <rect y="12" width="24" height="6" fill="#ed2939" />
      </template>

      <!-- NO 挪威 -->
      <template v-else-if="cc === 'NO'">
        <rect width="24" height="18" fill="#ba0c2f" />
        <rect x="6.5" width="4.4" height="18" fill="#ffffff" />
        <rect y="6.8" width="24" height="4.4" fill="#ffffff" />
        <rect x="7.5" width="2.4" height="18" fill="#00205b" />
        <rect y="7.8" width="24" height="2.4" fill="#00205b" />
      </template>
    </svg>

    <!-- 非常见国家代码兜底为轻量两字母标识 -->
    <span
      v-else
      class="inline-flex h-[13px] items-center rounded-[2px] bg-secondary px-1 text-[9px] font-semibold leading-none text-muted-foreground"
    >
      {{ cc }}
    </span>
  </span>
</template>
