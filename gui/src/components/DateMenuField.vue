<template>
  <v-menu
    v-model="menu"
    :close-on-content-click="false"
    transition="scale-transition"
    min-width="290px"
  >
    <template #activator="{ props: activatorProps }">
      <v-text-field
        :model-value="formatted"
        :label="label"
        :clearable="clearable"
        prepend-inner-icon="mdi-calendar-blank-outline"
        readonly
        v-bind="activatorProps"
        @click:clear.stop="emit('update:modelValue', '')"
      />
    </template>
    <v-card class="glass" rounded="xl">
      <v-date-picker :model-value="dateObj" color="primary" bg-color="transparent" @update:model-value="pick" />
    </v-card>
  </v-menu>
</template>

<script setup>
import { computed, ref } from 'vue'

// Date field with a picker in a menu. The model stays a "YYYY-MM-DD" string;
// the Date-object conversion Vuetify 3 pickers require is contained here.
const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, default: 'Date' },
  clearable: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue'])

const menu = ref(false)

const dateObj = computed(() =>
  props.modelValue ? new Date(`${props.modelValue}T00:00:00`) : null
)

const formatted = computed(() => {
  if (!props.modelValue) {
    return ''
  }
  const [year, month, day] = props.modelValue.split('-')
  return `${day}/${month}/${year}`
})

function pick (date) {
  if (!date) {
    return
  }
  const pad = (n) => String(n).padStart(2, '0')
  emit('update:modelValue', `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`)
  menu.value = false
}
</script>
