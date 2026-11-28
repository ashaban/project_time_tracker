<template>
  <svg class="brand-mark" :class="{ 'brand-mark--animated': animated }" :width="size" :height="size" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id="bm-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#b18cff" />
        <stop offset="100%" stop-color="#6a48ff" />
      </linearGradient>
    </defs>
    <rect x="20" y="2" width="8" height="5" rx="2" fill="url(#bm-grad)" />
    <rect x="35.5" y="8.5" width="5" height="4" rx="1.5" fill="url(#bm-grad)" transform="rotate(45 38 10.5)" />
    <circle cx="24" cy="27" r="17" fill="none" stroke="url(#bm-grad)" stroke-width="4" />
    <circle
      cx="24" cy="27" r="11" fill="none" stroke="#46d68c" stroke-width="3"
      stroke-linecap="round" stroke-dasharray="69.1" stroke-dashoffset="20" class="brand-mark__arc"
      transform="rotate(-90 24 27)"
    />
    <g class="brand-mark__hand">
      <line x1="24" y1="27" x2="24" y2="17" stroke="#e8e6f0" stroke-width="2.6" stroke-linecap="round" />
    </g>
    <circle cx="24" cy="27" r="2.4" fill="#e8e6f0" />
  </svg>
</template>

<script setup>
// Static by default (it sits in the app bar all day); `animated` spins the
// hand, used only on the short-lived login screen.
defineProps({
  size: { type: [Number, String], default: 34 },
  animated: { type: Boolean, default: false }
})
</script>

<style scoped>
.brand-mark {
  display: block;
  overflow: visible;
}

.brand-mark__hand {
  transform-origin: 24px 27px;
  transform: rotate(40deg);
}

.brand-mark--animated .brand-mark__hand {
  animation: bm-spin 6s linear infinite;
}

.brand-mark--animated .brand-mark__arc {
  animation: bm-arc 6s linear infinite;
}

@keyframes bm-spin {
  to { transform: rotate(360deg); }
}

@keyframes bm-arc {
  from { stroke-dashoffset: 69.1; }
  to { stroke-dashoffset: 0; }
}
</style>
