<template>
  <!-- a size container so the auto ratio can follow the width, like d-frame -->
  <div style="container-type: inline-size">
    <div
      :class="{ 'frame-placeholder': auto }"
      :style="style"
      class="d-flex"
    >
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// The space d-frame gives itself from the same attributes
// (cf. https://github.com/data-fair/frame/blob/master/lib/DFrameElement.ts, updateStyle):
// the direct height, the fixed ratio, the width-based auto ratio ('' or 'auto'),
// or without any of them the 150px of its loading slot.
const { height, aspectRatio } = defineProps<{ height?: string, aspectRatio?: string | boolean }>()

const style = computed(() => {
  if (height) return { minHeight: height }
  if (aspectRatio === undefined || aspectRatio === null || aspectRatio === false) return { minHeight: '150px' }
  if (aspectRatio !== '' && aspectRatio !== 'auto' && aspectRatio !== true) return { aspectRatio: String(aspectRatio) }
  return undefined
})
const auto = computed(() => style.value === undefined)
</script>

<style scoped>
/* same breakpoints as d-frame, on the frame width
   cf. https://github.com/data-fair/frame/blob/master/lib/DFrameElement.ts (actualAspectRatio) */
.frame-placeholder {
  aspect-ratio: 1;
}
@container (min-width: 500px) {
  .frame-placeholder {
    aspect-ratio: 4 / 3;
  }
}
@container (min-width: 800px) {
  .frame-placeholder {
    aspect-ratio: 16 / 9;
  }
}
@container (min-width: 1200px) {
  .frame-placeholder {
    aspect-ratio: 21 / 9;
  }
}
</style>
