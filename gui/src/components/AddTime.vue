<template>
  <v-container>
    <v-row>
      <v-col cols="12">
        <v-alert
          v-model="alert.success"
          style="width: 500px"
          type="success"
          closable
          transition="scale-transition"
        >
          {{ alert.msg }}
        </v-alert>
        <v-alert
          v-model="alert.fail"
          style="width: 500px"
          type="error"
          closable
          transition="scale-transition"
        >
          {{ alert.msg }}
        </v-alert>
        <v-card class="mx-auto" style="max-width: 1000px;">
          <v-toolbar color="grey-darken-1">
            <v-card-title class="font-weight-regular">Add Time (24 Hours Format)</v-card-title>
          </v-toolbar>
          <v-form v-model="formValid" class="pa-3 pt-4">
            <v-autocomplete
              v-model="project"
              autocomplete="off"
              :items="projects"
              :rules="[required('Project is required')]"
              item-title="name"
              item-value="_id"
              single-line
              clearable
              variant="filled"
              label="Project"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item v-bind="itemProps">
                  <template #append>
                    <v-chip size="x-small" variant="tonal" :color="item.raw.category === 'employer' ? 'indigo' : 'teal'">
                      {{ item.raw.category }}
                    </v-chip>
                  </template>
                </v-list-item>
              </template>
            </v-autocomplete>
            <v-row dense>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="startTime"
                  autocomplete="off"
                  :rules="[required('Start time is required'), validTime]"
                  variant="filled"
                  color="deep-purple"
                  label="Start Time*"
                  placeholder="e.g. 09:30"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="endTime"
                  autocomplete="off"
                  :rules="[required('End time is required'), validTime]"
                  variant="filled"
                  color="deep-purple"
                  label="End Time*"
                  placeholder="e.g. 17:00"
                />
              </v-col>
            </v-row>
            <p v-if="totalPreview" class="text-body-2 text-medium-emphasis mb-4">
              <v-icon size="small" start>mdi-sigma</v-icon>Total: <b>{{ totalPreview }}</b>
            </p>
            <v-textarea
              v-model="task"
              autocomplete="off"
              variant="filled"
              label="Task"
              rows="2"
              auto-grow
            />
            <DateMenuField v-model="date" label="Date" />
            <DateMenuField v-model="endDate" label="End Date (only if it ended on a later day)" />
          </v-form>
          <v-divider />
          <v-card-actions>
            <v-btn
              :disabled="!formValid"
              class="text-white"
              color="deep-purple-accent-4"
              variant="flat"
              @click="addTime"
            >
              <v-icon start>mdi-account-check</v-icon>Add
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '@/plugins/api'
import { durationSummary } from '@/composables/duration'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import { useProjects } from '@/composables/useProjects'
import DateMenuField from './DateMenuField.vue'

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
