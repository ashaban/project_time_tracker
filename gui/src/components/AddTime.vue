<template>
  <div class="page page--narrow">
    <AppToast :alert="alert" />
    <header class="page-head reveal" style="--i: 0">
      <div class="page-head__icon"><v-icon>mdi-clock-plus-outline</v-icon></div>
      <div>
        <div class="page-head__title">Log time</div>
        <div class="page-head__sub">Forgot to start the timer? Add the hours here (24-hour format).</div>
      </div>
    </header>

    <v-card class="glass form-card reveal" style="--i: 1">
      <v-form v-model="formValid" @submit.prevent="formValid && addTime()">
        <div class="section-label mb-3">Project</div>
        <v-autocomplete
          v-model="project"
          autocomplete="off"
          :items="projects"
          :rules="[required('Project is required')]"
          item-title="name"
          item-value="_id"
          clearable
          prepend-inner-icon="mdi-briefcase-outline"
          label="Choose a project*"
        >
          <template #item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps">
              <template #append>
                <v-chip size="x-small" variant="tonal" :color="item.raw.category === 'employer' ? 'info' : 'success'">
                  {{ item.raw.category }}
                </v-chip>
              </template>
            </v-list-item>
          </template>
        </v-autocomplete>

        <div class="section-label mt-2 mb-3">When</div>
        <v-row dense>
          <v-col cols="12" sm="6">
            <v-text-field
              v-model="startTime"
              autocomplete="off"
              :rules="[required('Start time is required'), validTime]"
              prepend-inner-icon="mdi-clock-start"
              label="Start time*"
              placeholder="e.g. 09:30"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <v-text-field
              v-model="endTime"
              autocomplete="off"
              :rules="[required('End time is required'), validTime]"
              prepend-inner-icon="mdi-clock-end"
              label="End time*"
              placeholder="e.g. 17:00"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <DateMenuField v-model="date" label="Date" />
          </v-col>
          <v-col cols="12" sm="6">
            <DateMenuField v-model="endDate" label="End date (if a later day)" clearable />
          </v-col>
        </v-row>

        <v-expand-transition>
          <div v-if="totalPreview" class="total-pill">
            <v-icon size="18">mdi-sigma</v-icon>
            <span>Total</span>
            <b class="digital">{{ totalPreview }}</b>
          </div>
        </v-expand-transition>

        <div class="section-label mt-4 mb-3">What did you work on</div>
        <v-textarea
          v-model="task"
          autocomplete="off"
          prepend-inner-icon="mdi-text"
          label="Task"
          rows="2"
          auto-grow
        />

        <div class="d-flex justify-end mt-2">
          <v-btn type="submit" size="large" class="btn-glow px-8" :disabled="!formValid">
            <v-icon start>mdi-check</v-icon>Add time
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '@/plugins/api'
import { durationSummary } from '@/composables/duration'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import { useProjects } from '@/composables/useProjects'
import DateMenuField from './DateMenuField.vue'
import AppToast from './AppToast.vue'

const ui = useUi()
const { alert, showSuccess, showFail } = useAlerts()
const { projects, getProjects } = useProjects()

const formValid = ref(false)
const project = ref('')
const task = ref('')
const startTime = ref('')
const endTime = ref('')
const date = ref(new Date().toISOString().slice(0, 10))
const endDate = ref('')

const totalPreview = computed(() =>
  durationSummary(startTime.value, endTime.value, date.value, endDate.value)
)

const required = (msg) => (v) => !!v || msg
const validTime = (v) =>
  !v || /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v.trim()) ||
  'Use 24h time, like 09:30 or 09:30:45'

async function addTime () {
  ui.dynamicProgress = true
  ui.progressTitle = 'Saving Time'
  try {
    await api.post('/addTime', {
      project: project.value,
      date: date.value,
      time: `${startTime.value.trim()}-${endTime.value.trim()}`,
      endDate: endDate.value && endDate.value !== date.value ? endDate.value : undefined,
      task: task.value || undefined
    })
    project.value = ''
    task.value = ''
    startTime.value = ''
    endTime.value = ''
    endDate.value = ''
    showSuccess('Time added successfully')
  } catch {
    showFail('This Time was not added, something went wrong')
  } finally {
    ui.dynamicProgress = false
  }
}

onMounted(() => getProjects('active'))
</script>

<style scoped>
.form-card {
  padding: 28px;
}

.total-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  padding: 10px 16px;
  border-radius: 14px;
  color: var(--ptt-text);
  background: rgba(70, 214, 140, 0.1);
  border: 1px solid rgba(70, 214, 140, 0.3);
}

.total-pill span {
  color: var(--ptt-muted);
}

.total-pill b {
  color: var(--ptt-green);
}

@media (max-width: 600px) {
  .form-card {
    padding: 20px 16px;
  }
}
</style>
