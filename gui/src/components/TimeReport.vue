<template>
  <v-container>
    <v-dialog v-if="editDialog" v-model="editDialog" persistent width="530px">
      <v-card width="530px">
        <v-toolbar color="secondary">
          <v-spacer />
          <v-btn icon @click="editDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </v-toolbar>
        <v-card-text>
          <v-form v-model="editFormValid">
            <v-autocomplete
              v-model="editProject"
              autocomplete="off"
              :items="projects"
              :rules="[required('Project is required')]"
              item-title="name"
              item-value="_id"
              single-line
              clearable
              variant="filled"
              label="Project"
            />
            <v-row dense>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="editStartTime"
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
                  v-model="editEndTime"
                  autocomplete="off"
                  :rules="[required('End time is required'), validTime]"
                  variant="filled"
                  color="deep-purple"
                  label="End Time*"
                  placeholder="e.g. 17:00"
                />
              </v-col>
            </v-row>
            <p v-if="editTotalPreview" class="text-body-2 text-medium-emphasis mb-4">
              <v-icon size="small" start>mdi-sigma</v-icon>Total: <b>{{ editTotalPreview }}</b>
            </p>
            <v-textarea
              v-model="editTask"
              autocomplete="off"
              variant="filled"
              label="Task"
              rows="2"
              auto-grow
            />
            <DateMenuField v-model="date" label="Date" />
            <DateMenuField v-model="editEndDate" label="End Date (only if it ended on a later day)" />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-btn color="error" variant="flat" @click="editDialog = false">
            <v-icon start>mdi-cancel</v-icon>Cancel
          </v-btn>
          <v-spacer />
          <v-btn :disabled="!editFormValid" color="primary" variant="flat" @click="saveEdit">
            <v-icon start>mdi-content-save</v-icon>Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="deleteDialog" max-width="480px">
      <v-card>
        <v-card-title class="font-weight-regular">Delete this time entry?</v-card-title>
        <v-card-text>
          <b>{{ deleteObject.project }}</b> — {{ deleteObject.date }},
          {{ deleteObject.timeRange }}
          <template v-if="deleteObject.task"><br />{{ deleteObject.task }}</template>
          <br /><br />This cannot be undone.
        </v-card-text>
        <v-card-actions>
          <v-btn variant="text" @click="deleteDialog = false">Cancel</v-btn>
          <v-spacer />
          <v-btn color="error" variant="flat" @click="deleteTime">
            <v-icon start>mdi-delete-outline</v-icon>Delete
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-row align="center">
      <v-col cols="12" sm="2">
        <DateMenuField v-model="startDate" label="Start Date" />
      </v-col>
      <v-col cols="12" sm="2">
        <DateMenuField v-model="endDate" label="End Date" />
      </v-col>
      <v-col cols="12" sm="2">
        <v-select
          v-model="categoryFilter"
          :items="[{ title: 'All', value: '' }, { title: 'Employer', value: 'employer' }, { title: 'Side jobs', value: 'side' }]"
          single-line
          label="Category"
        />
      </v-col>
      <v-col cols="12" sm="3">
        <v-autocomplete
          v-model="project"
          autocomplete="off"
          :items="filteredProjects"
          item-title="name"
          item-value="_id"
          single-line
          clearable
          label="Project"
        />
      </v-col>
      <v-col cols="12" sm="2">
        <v-btn color="secondary" rounded @click="getReport">
          <v-icon start>mdi-format-list-bulleted</v-icon> Filter
        </v-btn>
      </v-col>
    </v-row>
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
    <v-data-table class="report-table" :headers="reportHeader" :items="reportRows" item-value="_id">
      <template #[`item.timeRange`]="{ item }">
        {{ item.timeRange }}
        <v-chip v-if="overnightDays(item)" size="x-small" color="indigo" variant="tonal" class="ml-1">
          +{{ overnightDays(item) }}d
        </v-chip>
      </template>
      <template #[`item.actions`]="{ item }">
        <v-btn color="secondary" icon size="small" variant="text" @click="editTime(item)">
          <v-icon>mdi-pencil</v-icon>
        </v-btn>
        <v-btn color="error" icon size="small" variant="text" @click="confirmDelete(item)">
          <v-icon>mdi-delete-outline</v-icon>
        </v-btn>
      </template>
    </v-data-table>
    <v-row class="totals-row" dense>
      <v-col cols="auto">
        <b>Total {{ totalDays }} Days (8h)</b>
      </v-col>
      <v-col cols="auto">
        <b>Total {{ totalDurationHours }} Hours</b>
      </v-col>
      <v-col cols="auto">
        <b>Total {{ totalDurationMinutes }} Minutes</b>
      </v-col>
      <v-col cols="auto">
        <b>Total {{ totalDurationSeconds }} Seconds</b>
      </v-col>
      <v-col cols="auto">
        <b>Total {{ totalHours }} Hours:Minutes</b>
      </v-col>
    </v-row>
    <v-row class="totals-row text-medium-emphasis" dense>
      <v-col cols="auto">
        <b>Required {{ requiredDays }} {{ requiredDays === 1 ? 'Day' : 'Days' }}</b>
      </v-col>
      <v-col cols="auto">
        <b>Required {{ requiredHours }} Hours</b>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import api from '@/plugins/api'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import { useProjects } from '@/composables/useProjects'
import { durationSummary } from '@/composables/duration'
import DateMenuField from './DateMenuField.vue'

const ui = useUi()
const { alert, showSuccess, showFail } = useAlerts()
const { projects, getProjects } = useProjects()

const startDate = ref('')
const endDate = ref('')
const project = ref('')
const categoryFilter = ref('')

// Narrow the project dropdown to the chosen category; drop a selected project
// that falls outside it so the two filters can't contradict each other.
const filteredProjects = computed(() =>
  categoryFilter.value ? projects.value.filter((p) => p.category === categoryFilter.value) : projects.value
)
watch(categoryFilter, () => {
  if (project.value && !filteredProjects.value.some((p) => p._id === project.value)) {
    project.value = ''
  }
})

const reportRows = ref([])
const totalHours = ref('0:00')
const totalDurationHours = ref('')
const totalDurationMinutes = ref('')
const totalDurationSeconds = ref('')

// A working day is 8 hours
const totalDays = computed(() => ((parseFloat(totalDurationHours.value) || 0) / 8).toFixed(2))

// The range the current report was fetched with (refs may change before Filter is clicked)
const appliedStartDate = ref('')
const appliedEndDate = ref('')

// Working days (Mon-Fri) covered by the filtered range, inclusive
const requiredDays = computed(() => {
  if (!appliedStartDate.value || !appliedEndDate.value) {
    return 0
  }
  const end = new Date(appliedEndDate.value)
  let days = 0
  for (const d = new Date(appliedStartDate.value); d <= end; d.setDate(d.getDate() + 1)) {
    const weekday = d.getDay()
    if (weekday !== 0 && weekday !== 6) {
      days++
    }
  }
  return days
})
const requiredHours = computed(() => requiredDays.value * 8)
const reportHeader = [
  { title: 'Project', key: 'project' },
  { title: 'Date', key: 'date' },
  { title: 'Time Range', key: 'timeRange' },
  { title: 'Task', key: 'task' },
  { title: 'Hours', key: 'durationHours' },
  { title: 'Minutes', key: 'durationMinutes' },
  { title: 'Seconds', key: 'durationSeconds' },
  { title: '', key: 'actions', sortable: false }
]

const deleteDialog = ref(false)
const deleteObject = ref({})

const editDialog = ref(false)
const editFormValid = ref(false)
const timeObject = ref({})
const editProject = ref('')
const editTask = ref('')
const editStartTime = ref('')
const editEndTime = ref('')
const date = ref(new Date().toISOString().slice(0, 10))
const editEndDate = ref('')

const editTotalPreview = computed(() =>
  durationSummary(editStartTime.value, editEndTime.value, date.value, editEndDate.value)
)

const required = (msg) => (v) => !!v || msg
const validTime = (v) =>
  !v || /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v.trim()) ||
  'Use 24h time, like 09:30 or 09:30:45'

function dmyToYmd (dmy) {
  const [day, month, year] = dmy.split('-')
  return `${year}-${month}-${day}`
}

function overnightDays (item) {
  if (!item.endDate || item.endDate === item.date) {
    return 0
  }
  return Math.round((new Date(dmyToYmd(item.endDate)) - new Date(dmyToYmd(item.date))) / 86400000)
}

async function getReport () {
  const response = await api.get('/getTime', {
    params: {
      startDate: startDate.value,
      endDate: endDate.value,
      project: project.value || '',
      category: categoryFilter.value || ''
    }
  })
  appliedStartDate.value = startDate.value
  appliedEndDate.value = endDate.value
  reportRows.value = response.data.rows
  totalHours.value = response.data.totalHours
  totalDurationHours.value = response.data.totalDurationHours
  totalDurationMinutes.value = response.data.totalDurationMinutes
  totalDurationSeconds.value = response.data.totalDurationSeconds
}

function editTime (item) {
  timeObject.value = item
  editProject.value = item.project_id
  editTask.value = item.task || ''
  const [start, end] = String(item.timeRange).split('-')
  editStartTime.value = (start || '').trim()
  editEndTime.value = (end || '').trim()
  date.value = dmyToYmd(item.date)
  editEndDate.value = item.endDate && item.endDate !== item.date ? dmyToYmd(item.endDate) : ''
  editDialog.value = true
}

async function saveEdit () {
  ui.dynamicProgress = true
  ui.progressTitle = 'Saving Time'
  try {
    await api.post('/updateTime', {
      _id: timeObject.value._id,
      project: editProject.value,
      date: date.value,
      time: `${editStartTime.value.trim()}-${editEndTime.value.trim()}`,
      task: editTask.value,
      endDate: editEndDate.value && editEndDate.value !== date.value ? editEndDate.value : null
    })
    editProject.value = ''
    editStartTime.value = ''
    editEndTime.value = ''
    editDialog.value = false
    showSuccess('Time updated successfully')
    await getReport()
  } catch (err) {
    showFail('This Time was not updated, something went wrong')
    console.log(err.response && err.response.data)
  } finally {
    ui.dynamicProgress = false
  }
}

function confirmDelete (item) {
  deleteObject.value = item
  deleteDialog.value = true
}

async function deleteTime () {
  ui.dynamicProgress = true
  ui.progressTitle = 'Deleting Time'
  try {
    await api.delete('/deleteTime', { params: { id: deleteObject.value._id } })
    deleteDialog.value = false
    showSuccess('Time deleted successfully')
    await getReport()
  } catch (err) {
    showFail('This Time was not deleted, something went wrong')
    console.log(err.response && err.response.data)
  } finally {
    ui.dynamicProgress = false
  }
}

function defaultStartDate () {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  return `${today.getFullYear()}-${month}-01`
}

function defaultEndDate () {
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth() + 1
  const lastDay = new Date(year, month, 0).getDate()
  return `${year}-${String(month).padStart(2, '0')}-${lastDay}`
}

onMounted(() => {
  startDate.value = defaultStartDate()
  endDate.value = defaultEndDate()
  getReport()
  getProjects()
})
</script>

<style scoped>
/* Keep every cell on one line; only the task column may wrap */
.report-table :deep(thead th) {
  white-space: nowrap;
}

.report-table :deep(tbody td) {
  white-space: nowrap;
}

.report-table :deep(tbody td:nth-child(4)) {
  white-space: normal;
  min-width: 220px;
}

.totals-row {
  column-gap: 20px;
  margin-top: 8px;
}

.totals-row b {
  white-space: nowrap;
}
</style>
