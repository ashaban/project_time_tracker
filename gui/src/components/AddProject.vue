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
            <v-card-title class="font-weight-regular">Add New Project</v-card-title>
          </v-toolbar>
          <v-form v-model="formValid" class="pa-3 pt-4">
            <v-text-field
              v-model="name"
              autocomplete="off"
              :rules="[required('Project name is required')]"
              variant="filled"
              color="deep-purple"
              label="Project Name*"
            />
            <v-text-field
              v-model="code"
              autocomplete="off"
              :rules="[required('Tracking Code is required')]"
              variant="filled"
              color="deep-purple"
              label="Tracking Code*"
            />
            <v-select
              v-model="category"
              :items="[{ title: 'Side job', value: 'side' }, { title: 'Employer', value: 'employer' }]"
              variant="filled"
              label="Category"
            />
            <DateMenuField v-model="date" label="Date" />
          </v-form>
          <v-divider />
          <v-card-actions>
            <v-btn
              :disabled="!formValid"
              class="text-white"
              color="deep-purple-accent-4"
              variant="flat"
              @click="addProject"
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
import { ref } from 'vue'
import api from '@/plugins/api'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import DateMenuField from './DateMenuField.vue'

const ui = useUi()
const { alert, showSuccess, showFail } = useAlerts()

const formValid = ref(false)
const name = ref('')
const code = ref('')
const category = ref('side')
const date = ref(new Date().toISOString().slice(0, 10))

const required = (msg) => (v) => !!v || msg

async function addProject () {
  ui.dynamicProgress = true
  ui.progressTitle = 'Saving Project'
  try {
    await api.post('/addProject', {
      name: name.value,
      date: date.value,
      code: code.value,
      category: category.value
    })
    name.value = ''
    code.value = ''
    showSuccess('Project added successfully')
  } catch (err) {
    showFail('This Project was not added, something went wrong')
    console.log(err.response && err.response.data)
  } finally {
    ui.dynamicProgress = false
  }
}
</script>
