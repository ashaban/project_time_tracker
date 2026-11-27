<template>
  <div class="page">
    <AppToast :alert="alert" />
    <header class="page-head reveal" style="--i: 0">
      <div class="page-head__icon"><v-icon>mdi-briefcase-outline</v-icon></div>
      <div class="flex-grow-1">
        <div class="page-head__title">Projects</div>
        <div class="page-head__sub">{{ activeCount }} active · {{ reportRows.length - activeCount }} archived</div>
      </div>
      <v-btn class="btn-glow d-none d-sm-flex" :to="{ name: 'AddProject' }">
        <v-icon start>mdi-plus</v-icon>New project
      </v-btn>
    </header>

    <div class="toolbar reveal" style="--i: 1">
      <v-text-field
        v-model="search"
        prepend-inner-icon="mdi-magnify"
        label="Search projects"
        hide-details
        clearable
        class="toolbar__search"
      />
      <v-btn-toggle v-model="statusFilter" mandatory divided rounded="lg" density="comfortable" class="toolbar__toggle">
        <v-btn value="">All</v-btn>
        <v-btn value="active">Active</v-btn>
        <v-btn value="inactive">Archived</v-btn>
      </v-btn-toggle>
    </div>

    <v-data-table
      class="glass reveal"
      style="--i: 2"
      :headers="reportHeader"
      :items="visibleRows"
      :search="search"
      :loading="loading"
      item-value="_id"
    >
      <template #[`item.name`]="{ item }">
        <div class="d-flex align-center ga-3 py-2">
          <span class="proj-avatar" :class="`proj-avatar--${item.category}`">{{ item.name.charAt(0).toUpperCase() }}</span>
          <span class="font-weight-medium">{{ item.name }}</span>
        </div>
      </template>
      <template #[`item.code`]="{ item }">
        <span class="digital text-medium-emphasis">{{ item.code }}</span>
      </template>
      <template #[`item.category`]="{ item }">
        <v-chip size="small" variant="tonal" :color="item.category === 'employer' ? 'info' : 'success'">
          {{ item.category === 'employer' ? 'Employer' : 'Side job' }}
        </v-chip>
      </template>
      <template #[`item.status`]="{ item }">
        <span class="status" :class="`status--${item.status}`">
          <span class="status__dot" />{{ item.status === 'active' ? 'Active' : 'Archived' }}
        </span>
      </template>
      <template #[`item.actions`]="{ item }">
        <v-switch
          :model-value="item.status === 'active'"
          color="success"
          inset
          hide-details
          density="compact"
          :loading="busyId === item._id"
          :title="item.status === 'active' ? 'Archive project' : 'Reactivate project'"
          @update:model-value="(on) => changeStatus(item._id, on ? 'active' : 'inactive')"
        />
      </template>
      <template #no-data>
        <div class="py-8 text-medium-emphasis">No projects match.</div>
      </template>
    </v-data-table>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '@/plugins/api'
import { useAlerts } from '@/composables/useAlerts'
import AppToast from './AppToast.vue'

const { alert, showSuccess, showFail } = useAlerts()

const reportRows = ref([])
const loading = ref(false)
const busyId = ref('')
const search = ref('')
const statusFilter = ref('')

const reportHeader = [
  { title: 'Name', key: 'name' },
  { title: 'Code', key: 'code' },
  { title: 'Category', key: 'category' },
  { title: 'Status', key: 'status' },
  { title: 'Active', key: 'actions', sortable: false, align: 'end' }
]

const activeCount = computed(() => reportRows.value.filter((r) => r.status === 'active').length)
const visibleRows = computed(() =>
  statusFilter.value ? reportRows.value.filter((r) => r.status === statusFilter.value) : reportRows.value
)

async function getReport () {
  loading.value = true
  try {
    const response = await api.get('/getProjects')
    reportRows.value = response.data
  } finally {
    loading.value = false
  }
}

async function changeStatus (id, status) {
  busyId.value = id
  try {
    await api.post('/changeProjectStatus', { id, status })
    await getReport()
    showSuccess(status === 'active' ? 'Project reactivated' : 'Project archived')
  } catch (err) {
    showFail('Could not change the project status, please retry')
    console.log(err.response && err.response.data)
  } finally {
    busyId.value = ''
  }
}

onMounted(getReport)
</script>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}

.toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
}

.toolbar__toggle {
  border: 1px solid var(--ptt-line);
}

.proj-avatar {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 0.85rem;
  flex-shrink: 0;
}

.proj-avatar--side {
  color: var(--ptt-green);
  background: rgba(70, 214, 140, 0.12);
}

.proj-avatar--employer {
  color: #5ab8ff;
  background: rgba(90, 184, 255, 0.12);
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.88rem;
}

.status__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.status--active .status__dot {
  background: var(--ptt-green);
  box-shadow: 0 0 10px rgba(70, 214, 140, 0.7);
}

.status--inactive {
  color: var(--ptt-faint);
}

.status--inactive .status__dot {
  background: rgba(232, 230, 240, 0.3);
}

:deep(.v-switch__track) {
  opacity: 1;
  background: rgba(232, 230, 240, 0.16);
}

:deep(.v-selection-control--dirty .v-switch__track) {
  background: rgba(70, 214, 140, 0.55);
}

:deep(.v-switch__thumb) {
  color: #fff;
  background: #fff;
}

:deep(.v-switch) {
  display: inline-flex;
  justify-content: flex-end;
}
</style>
