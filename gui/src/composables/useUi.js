import { reactive } from 'vue'

// Shared UI state for the global progress and error dialogs (replaces the
// old state-only Vuex store).
const ui = reactive({
  dialogError: false,
  errorTitle: '',
  errorDescription: '',
  dynamicProgress: false,
  progressTitle: ''
})

export function useUi () {
  return ui
}
