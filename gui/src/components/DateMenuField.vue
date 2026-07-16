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
        prepend-icon="mdi-calendar"
        readonly
        v-bind="activatorProps"
      />
    </template>
    <v-date-picker :model-value="dateObj" @update:model-value="pick" />
  </v-menu>
</template>

<script setup>
import { computed, ref } from 'vue'

// Date field with a picker in a menu. The model stays a "YYYY-MM-DD" string;
// the Date-object conversion Vuetify 3 pickers require is contained here.
const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, default: 'Date' }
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
  const pad = (n) => String(n).padStart(2, '0')
  emit('update:modelValue', `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`)
  menu.value = false
}
</script>
