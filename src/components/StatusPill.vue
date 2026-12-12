<script setup lang="ts">
defineProps<{ status: string }>();
</script>
<template>
  <span class="status-pill" :class="status"
    ><i />{{ status === "active" ? "Valid" : status }}</span
  >
</template>
