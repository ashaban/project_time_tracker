<template>
  <v-snackbar
    v-model="alert.success"
    location="top right"
    :timeout="3000"
    color="success"
    variant="flat"
    rounded="lg"
    class="app-toast"
  >
    <div class="d-flex align-center ga-3">
      <v-icon>mdi-check-circle</v-icon>
      <span>{{ alert.msg }}</span>
    </div>
  </v-snackbar>
  <v-snackbar
    v-model="alert.fail"
    location="top right"
    :timeout="-1"
    color="error"
    variant="flat"
    rounded="lg"
    class="app-toast"
  >
    <div class="d-flex align-center ga-3">
      <v-icon>mdi-alert-circle</v-icon>
      <span>{{ alert.msg }}</span>
    </div>
    <template #actions>
      <v-btn icon="mdi-close" variant="text" size="small" @click="alert.fail = false" />
    </template>
  </v-snackbar>
</template>

<script setup>
// Renders a useAlerts() state as toasts: success fades after 3s, failures
// stay until dismissed.
defineProps({
  alert: { type: Object, required: true }
})
</script>

<style scoped>
.app-toast :deep(.v-snackbar__wrapper) {
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
  margin-top: 76px;
}

.app-toast :deep(.v-snackbar__content) {
  font-weight: 500;
  color: #0d0c15;
}

.app-toast :deep(.v-snackbar__wrapper.bg-error .v-snackbar__content) {
  color: #1a0b10;
}
</style>
