<template>
  <v-container>
    <v-data-table :headers="reportHeader" :items="reportRows" item-value="_id">
      <template #[`item.category`]="{ item }">
        <v-chip size="small" variant="tonal" :color="item.category === 'employer' ? 'indigo' : 'teal'">
          {{ item.category }}
        </v-chip>
      </template>
      <template #[`item.actions`]="{ item }">
        <v-btn
          v-if="item.status === 'active'"
          color="secondary"
          rounded
          size="small"
          @click="changeStatus(item._id, 'inactive')"
        >
          <v-icon start>mdi-pencil</v-icon>
          Deactivate
        </v-btn>
        <v-btn
          v-else
          color="secondary"
          rounded
          size="small"
          @click="changeStatus(item._id, 'active')"
        >
          <v-icon start>mdi-pencil</v-icon>
          Activate
        </v-btn>
      </template>
    </v-data-table>
  </v-container>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import api from '@/plugins/api'
import { useUi } from '@/composables/useUi'

const ui = useUi()

const reportRows = ref([])
const reportHeader = [
  { title: 'Name', key: 'name' },
  { title: 'Code', key: 'code' },
  { title: 'Category', key: 'category' },
  { title: 'Status', key: 'status' },
  { title: '', key: 'actions', sortable: false }
]

async function getReport () {
  const response = await api.get('/getProjects')
  reportRows.value = response.data
}

async function changeStatus (id, status) {
  ui.dynamicProgress = true
  ui.progressTitle = 'Changing Status'
  try {
    await api.post('/changeProjectStatus', { id, status })
    await getReport()
  } catch (err) {
    console.log(err.response && err.response.data)
  } finally {
    ui.dynamicProgress = false
  }
}

onMounted(getReport)
</script>
