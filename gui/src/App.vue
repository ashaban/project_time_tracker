<template>
  <v-app>
    <v-app-bar color="secondary">
      <v-toolbar-title>PROJECT TIME TRACKER</v-toolbar-title>
      <v-spacer />
      <v-btn variant="text" :to="{ name: 'TrackTime' }">
        <v-icon start>mdi-plus</v-icon> Start Working
      </v-btn>
      <v-btn variant="text" :to="{ name: 'AddTime' }">
        <v-icon start>mdi-plus</v-icon> Add Time Manually
      </v-btn>
      <v-btn variant="text" :to="{ name: 'TimeReport' }">
        <v-icon start>mdi-format-list-bulleted</v-icon> Time Report
      </v-btn>
      <v-btn variant="text" :to="{ name: 'AddProject' }">
        <v-icon start>mdi-plus</v-icon> Add Project
      </v-btn>
      <v-btn variant="text" :to="{ name: 'ProjectsReport' }">
        <v-icon start>mdi-format-list-bulleted</v-icon> Projects
      </v-btn>
      <v-spacer />
    </v-app-bar>
    <v-main>
      <v-dialog v-model="ui.dynamicProgress" persistent width="300">
        <v-card color="primary">
          <v-card-text>
            {{ ui.progressTitle }}
            <v-progress-linear indeterminate color="white" class="mb-0" />
          </v-card-text>
        </v-card>
      </v-dialog>
      <v-dialog v-model="ui.dialogError" persistent max-width="500px">
        <v-card>
          <v-toolbar color="primary">
            <v-toolbar-title>{{ ui.errorTitle }}</v-toolbar-title>
          </v-toolbar>
          <v-card-text>
            {{ ui.errorDescription }}
          </v-card-text>
          <v-card-actions>
            <v-btn color="primary" @click="ui.dialogError = false">Ok</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
      <router-view />
    </v-main>
    <v-footer app color="secondary" />
  </v-app>
</template>

<script setup>
import { useUi } from '@/composables/useUi'

const ui = useUi()
</script>
