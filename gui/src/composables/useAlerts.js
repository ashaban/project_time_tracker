import { reactive } from 'vue'

export function useAlerts () {
  const alert = reactive({
    success: false,
    fail: false,
    msg: ''
  })

  function showSuccess (msg) {
    alert.msg = msg
    alert.success = true
    setTimeout(() => {
      alert.success = false
    }, 3000)
  }

  function showFail (msg) {
    alert.msg = msg
    alert.fail = true
  }

  return { alert, showSuccess, showFail }
}
