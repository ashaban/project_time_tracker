import { ref } from 'vue'
import api from '@/plugins/api'

export function useProjects () {
  const projects = ref([])

  async function getProjects (status = '') {
    const response = await api.get('/getProjects', { params: { status } })
    projects.value = response.data.sort(
      (a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name)
    )
  }

  return { projects, getProjects }
}
