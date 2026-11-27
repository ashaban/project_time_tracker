<template>
  <div class="page page--narrow">
    <AppToast :alert="alert" />
    <header class="page-head reveal" style="--i: 0">
      <div class="page-head__icon"><v-icon>mdi-folder-plus-outline</v-icon></div>
      <div>
        <div class="page-head__title">New project</div>
        <div class="page-head__sub">Projects appear in the timer and reports as soon as they're added.</div>
      </div>
    </header>

    <v-card class="glass form-card reveal" style="--i: 1">
      <v-form v-model="formValid" @submit.prevent="formValid && addProject()">
        <v-text-field
          v-model="name"
          autocomplete="off"
          :rules="[required('Project name is required')]"
          prepend-inner-icon="mdi-briefcase-outline"
          label="Project name*"
          class="mb-2"
        />
        <v-text-field
          v-model="code"
          autocomplete="off"
          :rules="[required('Tracking code is required')]"
          prepend-inner-icon="mdi-pound"
          label="Tracking code*"
          class="mb-2"
        />

        <div class="section-label mb-3">Category</div>
        <div class="cat-grid mb-5">
          <button
            v-for="c in CATEGORIES"
            :key="c.value"
            type="button"
            class="cat"
            :class="{ 'cat--on': category === c.value, [`cat--${c.value}`]: true }"
            @click="category = c.value"
          >
            <span class="cat__icon"><v-icon>{{ c.icon }}</v-icon></span>
            <span>
              <span class="cat__title">{{ c.title }}</span>
              <span class="cat__sub">{{ c.sub }}</span>
            </span>
            <v-icon class="cat__check" size="20">mdi-check-circle</v-icon>
          </button>
        </div>

        <DateMenuField v-model="date" label="Start date" />

        <div class="d-flex justify-end mt-2">
          <v-btn type="submit" size="large" class="btn-glow px-8" :disabled="!formValid">
            <v-icon start>mdi-plus</v-icon>Add project
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import api from '@/plugins/api'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import DateMenuField from './DateMenuField.vue'
import AppToast from './AppToast.vue'

const CATEGORIES = [
  { value: 'side', title: 'Side job', sub: 'Freelance & personal work', icon: 'mdi-rocket-launch-outline' },
  { value: 'employer', title: 'Employer', sub: 'Work for your main job', icon: 'mdi-office-building-outline' }
]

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

<style scoped>
.form-card {
  padding: 28px;
}

.cat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}

.cat {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  text-align: left;
  border-radius: 16px;
  color: var(--ptt-text);
  border: 1px solid var(--ptt-line);
  background: rgba(232, 230, 240, 0.03);
  cursor: pointer;
  transition: transform 0.25s var(--ptt-ease), border-color 0.25s ease, background 0.25s ease;
}

.cat:hover {
  transform: translateY(-2px);
  border-color: rgba(232, 230, 240, 0.22);
}

.cat__icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: rgba(232, 230, 240, 0.06);
  transition: background 0.25s ease, color 0.25s ease;
}

.cat__title {
  display: block;
  font-weight: 600;
}

.cat__sub {
  display: block;
  font-size: 0.8rem;
  color: var(--ptt-muted);
}

.cat__check {
  position: absolute;
  top: 10px;
  right: 10px;
  opacity: 0;
  transform: scale(0.5);
  transition: opacity 0.25s ease, transform 0.3s var(--ptt-ease);
}

.cat--on .cat__check {
  opacity: 1;
  transform: none;
}

.cat--side.cat--on {
  border-color: rgba(70, 214, 140, 0.55);
  background: rgba(70, 214, 140, 0.08);
}

.cat--side.cat--on .cat__icon,
.cat--side .cat__check {
  color: var(--ptt-green);
}

.cat--side.cat--on .cat__icon {
  background: rgba(70, 214, 140, 0.15);
}

.cat--employer.cat--on {
  border-color: rgba(90, 184, 255, 0.55);
  background: rgba(90, 184, 255, 0.08);
}

.cat--employer.cat--on .cat__icon,
.cat--employer .cat__check {
  color: #5ab8ff;
}

.cat--employer.cat--on .cat__icon {
  background: rgba(90, 184, 255, 0.15);
}

@media (max-width: 600px) {
  .form-card {
    padding: 20px 16px;
  }
}
</style>
