<template>
  <div class="page">
    <AppToast :alert="alert" />

    <v-dialog v-if="editDialog" v-model="editDialog" persistent max-width="560px">
      <v-card class="glass">
        <div class="dlg-head">
          <div class="page-head__icon dlg-head__icon"><v-icon>mdi-pencil-outline</v-icon></div>
          <div class="flex-grow-1">
            <div class="text-h6 font-weight-bold">Edit time entry</div>
            <div class="text-body-2 text-medium-emphasis">{{ timeObject.project }} · {{ timeObject.date }}</div>
          </div>
          <v-btn icon="mdi-close" variant="text" @click="editDialog = false" />
        </div>
        <v-card-text>
          <v-form v-model="editFormValid">
            <v-autocomplete
              v-model="editProject"
              autocomplete="off"
              :items="projects"
              :rules="[required('Project is required')]"
              item-title="name"
              item-value="_id"
              clearable
              prepend-inner-icon="mdi-briefcase-outline"
              label="Project"
            />
            <v-row dense>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="editStartTime"
                  autocomplete="off"
                  :rules="[required('Start time is required'), validTime]"
                  prepend-inner-icon="mdi-clock-start"
                  label="Start time*"
                  placeholder="e.g. 09:30"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="editEndTime"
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
                <DateMenuField v-model="editEndDate" label="End date (if later day)" clearable />
              </v-col>
            </v-row>
            <p v-if="editTotalPreview" class="text-body-2 text-medium-emphasis mb-4">
              <v-icon size="small" start>mdi-sigma</v-icon>Total: <b class="digital text-success">{{ editTotalPreview }}</b>
            </p>
            <v-textarea
              v-model="editTask"
              autocomplete="off"
              prepend-inner-icon="mdi-text"
              label="Task"
              rows="2"
              auto-grow
            />
          </v-form>
        </v-card-text>
        <v-card-actions class="px-6 pb-5">
          <v-btn variant="text" @click="editDialog = false">Cancel</v-btn>
          <v-spacer />
          <v-btn :disabled="!editFormValid" class="btn-glow px-6" @click="saveEdit">
            <v-icon start>mdi-content-save-outline</v-icon>Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="deleteDialog" max-width="440px">
      <v-card class="glass text-center pa-2">
        <v-card-text class="pt-6">
          <div class="danger-icon"><v-icon size="28">mdi-delete-outline</v-icon></div>
          <div class="text-h6 font-weight-bold mt-4">Delete this entry?</div>
          <div class="text-body-2 text-medium-emphasis mt-2">
            <b class="text-high-emphasis">{{ deleteObject.project }}</b> · {{ deleteObject.date }} ·
            <span class="digital">{{ deleteObject.timeRange }}</span>
            <template v-if="deleteObject.task"><br>{{ deleteObject.task }}</template>
          </div>
          <div class="text-caption text-medium-emphasis mt-3">This cannot be undone.</div>
        </v-card-text>
        <v-card-actions class="justify-center pb-4">
          <v-btn variant="text" @click="deleteDialog = false">Cancel</v-btn>
          <v-btn color="error" variant="flat" class="px-5" @click="deleteTime">
            <v-icon start>mdi-delete-outline</v-icon>Delete
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <header class="page-head reveal" style="--i: 0">
      <div class="page-head__icon"><v-icon>mdi-chart-box-outline</v-icon></div>
      <div>
        <div class="page-head__title">Reports</div>
        <div class="page-head__sub">{{ rangeLabel }}</div>
      </div>
    </header>

    <v-card class="glass filters reveal" style="--i: 1">
      <div class="presets">
        <button
          v-for="p in PRESETS"
          :key="p.key"
          type="button"
          class="preset"
          :class="{ 'preset--on': activePreset === p.key }"
          @click="applyPreset(p.key)"
        >
          {{ p.title }}
        </button>
      </div>
      <v-row dense align="center">
        <v-col cols="12" sm="6" md="2">
          <DateMenuField v-model="startDate" label="From" />
        </v-col>
        <v-col cols="12" sm="6" md="2">
          <DateMenuField v-model="endDate" label="To" />
        </v-col>
        <v-col cols="12" sm="6" md="3">
          <v-select
            v-model="categoryFilter"
            :items="[{ title: 'All categories', value: '' }, { title: 'Employer', value: 'employer' }, { title: 'Side jobs', value: 'side' }]"
            prepend-inner-icon="mdi-shape-outline"
            label="Category"
          />
        </v-col>
        <v-col cols="12" sm="6" md="3">
          <v-autocomplete
            v-model="project"
            autocomplete="off"
            :items="filteredProjects"
            item-title="name"
            item-value="_id"
            clearable
            prepend-inner-icon="mdi-briefcase-outline"
            label="All projects"
          />
        </v-col>
        <v-col cols="12" md="2" class="d-flex">
          <v-btn class="btn-glow flex-grow-1 mb-md-5" size="large" :loading="loading" @click="runFilter">
            <v-icon start>mdi-filter-variant</v-icon>Apply
          </v-btn>
        </v-col>
      </v-row>
    </v-card>

    <div class="stats">
      <div class="stat glass glass-hover reveal" style="--i: 2">
        <div class="stat__icon stat__icon--violet"><v-icon>mdi-clock-outline</v-icon></div>
        <div class="stat__label">Hours worked</div>
        <div class="stat__value digital">{{ animHours.toFixed(2) }}</div>
        <div class="stat__sub">{{ totalHours }} h:mm</div>
      </div>
      <div class="stat glass glass-hover reveal" style="--i: 3">
        <div class="stat__icon stat__icon--green"><v-icon>mdi-calendar-check-outline</v-icon></div>
        <div class="stat__label">Days (8h)</div>
        <div class="stat__value digital">{{ animDays.toFixed(2) }}</div>
        <div class="stat__sub">of {{ requiredDays }} working {{ requiredDays === 1 ? 'day' : 'days' }}</div>
      </div>
      <div class="stat glass glass-hover reveal" style="--i: 4">
        <div class="stat__icon stat__icon--amber"><v-icon>mdi-flag-checkered</v-icon></div>
        <div class="stat__label">Required hours</div>
        <div class="stat__value digital">{{ Math.round(animRequired) }}</div>
        <div class="stat__sub">{{ remainingLabel }}</div>
      </div>
      <div class="stat glass glass-hover reveal" style="--i: 5">
        <div class="stat__icon stat__icon--blue"><v-icon>mdi-format-list-numbered</v-icon></div>
        <div class="stat__label">Entries</div>
        <div class="stat__value digital">{{ Math.round(animEntries) }}</div>
        <div class="stat__sub">{{ totalDurationMinutes || '0.00' }} min · {{ totalDurationSeconds || 0 }} s</div>
      </div>
    </div>

    <div class="progress glass reveal" style="--i: 6">
      <div class="d-flex justify-space-between align-center mb-2">
        <span class="section-label">Progress toward required hours</span>
        <span class="digital progress__pct" :class="{ 'progress__pct--done': progressPct >= 100 }">{{ Math.round(animPct) }}%</span>
      </div>
      <div class="progress__track">
        <div class="progress__bar" :class="{ 'progress__bar--done': progressPct >= 100 }" :style="{ width: Math.min(100, progressPct) + '%' }" />
      </div>
    </div>

    <v-data-table
      class="glass report-table reveal"
      style="--i: 7"
      :headers="reportHeader"
      :items="reportRows"
      :loading="loading"
      item-value="_id"
    >
      <template #[`item.project`]="{ item }">
        <span class="font-weight-medium">{{ item.project }}</span>
      </template>
      <template #[`item.timeRange`]="{ item }">
        <span class="digital">{{ item.timeRange }}</span>
        <v-chip v-if="overnightDays(item)" size="x-small" color="info" variant="tonal" class="ml-1">
          +{{ overnightDays(item) }}d
        </v-chip>
      </template>
      <template #[`item.durationHours`]="{ item }">
        <span class="hours-pill digital">{{ item.durationHours }}</span>
      </template>
      <template #[`item.durationMinutes`]="{ item }">
        <span class="digital text-medium-emphasis">{{ item.durationMinutes }}</span>
      </template>
      <template #[`item.durationSeconds`]="{ item }">
        <span class="digital text-medium-emphasis">{{ item.durationSeconds }}</span>
      </template>
      <template #[`item.actions`]="{ item }">
        <div class="row-actions">
          <v-btn icon size="small" variant="text" color="secondary" title="Edit" @click="editTime(item)">
            <v-icon>mdi-pencil-outline</v-icon>
          </v-btn>
          <v-btn icon size="small" variant="text" color="error" title="Delete" @click="confirmDelete(item)">
            <v-icon>mdi-delete-outline</v-icon>
          </v-btn>
        </div>
      </template>
      <template #no-data>
        <div class="py-10 text-medium-emphasis">
          <v-icon size="36" class="mb-2">mdi-calendar-blank-outline</v-icon>
          <div>No time logged in this range.</div>
        </div>
      </template>
    </v-data-table>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import api from '@/plugins/api'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import { useProjects } from '@/composables/useProjects'
import { durationSummary } from '@/composables/duration'
import DateMenuField from './DateMenuField.vue'
import AppToast from './AppToast.vue'
import { useCountUp } from '@/composables/useCountUp'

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

const loading = ref(false)

const progressPct = computed(() =>
  requiredHours.value ? ((parseFloat(totalDurationHours.value) || 0) / requiredHours.value) * 100 : 0
)
const remainingLabel = computed(() => {
  const left = requiredHours.value - (parseFloat(totalDurationHours.value) || 0)
  return left > 0 ? `${left.toFixed(1)} h to go` : 'Target reached'
})

const animHours = useCountUp(() => parseFloat(totalDurationHours.value) || 0)
const animDays = useCountUp(() => parseFloat(totalDays.value) || 0)
const animRequired = useCountUp(requiredHours)
const animEntries = useCountUp(() => reportRows.value.length)
const animPct = useCountUp(progressPct)

const fmtLong = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const rangeLabel = computed(() =>
  appliedStartDate.value && appliedEndDate.value
    ? `${fmtLong(appliedStartDate.value)} – ${fmtLong(appliedEndDate.value)}`
    : 'Pick a date range'
)

// Quick ranges
const PRESETS = [
  { key: 'week', title: 'This week' },
  { key: 'month', title: 'This month' },
  { key: 'lastMonth', title: 'Last month' },
  { key: 'year', title: 'This year' }
]
const activePreset = ref('month')
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function applyPreset (key) {
  const t = new Date()
  let from
  let to
  if (key === 'week') {
    from = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7))
    to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6)
  } else if (key === 'lastMonth') {
    from = new Date(t.getFullYear(), t.getMonth() - 1, 1)
    to = new Date(t.getFullYear(), t.getMonth(), 0)
  } else if (key === 'year') {
    from = new Date(t.getFullYear(), 0, 1)
    to = new Date(t.getFullYear(), 11, 31)
  } else {
    from = new Date(t.getFullYear(), t.getMonth(), 1)
    to = new Date(t.getFullYear(), t.getMonth() + 1, 0)
  }
  startDate.value = ymd(from)
  endDate.value = ymd(to)
  activePreset.value = key
  getReport()
}

function runFilter () {
  activePreset.value = ''
  getReport()
}

async function getReport () {
  loading.value = true
  try {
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
  } catch (err) {
    showFail('Could not load the report, please retry')
  } finally {
    loading.value = false
  }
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
.filters {
  padding: 20px 20px 4px;
  margin-bottom: 20px;
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.preset {
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--ptt-muted);
  border: 1px solid var(--ptt-line);
  background: rgba(232, 230, 240, 0.03);
  cursor: pointer;
  transition: all 0.25s var(--ptt-ease);
}

.preset:hover {
  color: var(--ptt-text);
  border-color: rgba(232, 230, 240, 0.25);
}

.preset--on {
  color: #fff;
  border-color: transparent;
  background: linear-gradient(135deg, #9a7dff, #6a48ff);
  box-shadow: 0 6px 16px rgba(122, 92, 255, 0.4);
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.stat {
  position: relative;
  border-radius: 22px;
  padding: 20px;
  overflow: hidden;
}

.stat__icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  margin-bottom: 14px;
}

.stat__icon--violet { color: #b18cff; background: rgba(139, 108, 255, 0.15); }
.stat__icon--green { color: var(--ptt-green); background: rgba(70, 214, 140, 0.14); }
.stat__icon--amber { color: var(--ptt-amber); background: rgba(255, 194, 71, 0.14); }
.stat__icon--blue { color: #5ab8ff; background: rgba(90, 184, 255, 0.14); }

.stat__label {
  font-size: 0.8rem;
  color: var(--ptt-muted);
}

.stat__value {
  font-size: 2rem;
  font-weight: 500;
  line-height: 1.2;
  color: var(--ptt-text);
  margin-top: 2px;
}

.stat__sub {
  font-size: 0.78rem;
  color: var(--ptt-faint);
  margin-top: 4px;
}

.progress {
  border-radius: 20px;
  padding: 18px 20px;
  margin-bottom: 20px;
}

.progress__pct {
  font-size: 0.95rem;
  color: var(--ptt-violet-2);
}

.progress__pct--done {
  color: var(--ptt-green);
}

.progress__track {
  height: 10px;
  border-radius: 999px;
  background: rgba(232, 230, 240, 0.07);
  overflow: hidden;
}

.progress__bar {
  position: relative;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #6a48ff, #b18cff);
  box-shadow: 0 0 16px rgba(139, 108, 255, 0.55);
  transition: width 1.1s var(--ptt-ease);
  overflow: hidden;
}

.progress__bar--done {
  background: linear-gradient(90deg, #1fbf7a, #46d68c);
  box-shadow: 0 0 16px rgba(70, 214, 140, 0.55);
}

.progress__bar::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
  transform: translateX(-100%);
  will-change: transform;
  animation: sheen 2.4s ease-in-out 3;
}

@keyframes sheen {
  to { transform: translateX(100%); }
}

.hours-pill {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 8px;
  color: var(--ptt-violet-2);
  background: rgba(139, 108, 255, 0.12);
}

.row-actions {
  display: flex;
  justify-content: flex-end;
  opacity: 0.55;
  transition: opacity 0.2s ease;
}

.report-table :deep(tbody tr:hover) .row-actions {
  opacity: 1;
}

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
  color: var(--ptt-muted);
}

.dlg-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px 20px 6px 24px;
}

.dlg-head__icon {
  width: 42px;
  height: 42px;
}

.danger-icon {
  width: 60px;
  height: 60px;
  margin: 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #ff6b81;
  background: rgba(255, 107, 129, 0.12);
  box-shadow: 0 0 0 8px rgba(255, 107, 129, 0.05);
}
</style>
