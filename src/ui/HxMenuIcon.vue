<script setup lang="ts">
import { computed } from 'vue'
import { resolveMenuIcon } from './menuIcons'

const props = withDefaults(
  defineProps<{
    name?: string
    title?: string
    size?: number
    strokeWidth?: number
  }>(),
  {
    name: undefined,
    title: '',
    size: 15,
    strokeWidth: 1.7,
  },
)

const iconName = computed(() => resolveMenuIcon(props.title, props.name))
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="hx-menu-icon"
    :data-icon="iconName"
    data-testid="menu-icon"
    aria-hidden="true"
  >
    <template v-if="iconName === 'calendar'">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2" />
    </template>
    <template v-else-if="iconName === 'sales'">
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12.5h18M10.5 12.5v2h3v-2" />
    </template>
    <template v-else-if="iconName === 'finance'">
      <path d="M19 7V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" />
      <rect x="14" y="10" width="7" height="4" rx="1.5" />
      <path d="M3 8h16" />
    </template>
    <template v-else-if="iconName === 'hr'">
      <circle cx="9" cy="7.5" r="3" />
      <path d="M3 19.5a6 6 0 0 1 12 0" />
      <circle cx="16.5" cy="8.5" r="2.2" />
      <path d="M16.5 13.5a4.5 4.5 0 0 1 4.5 4.5" />
    </template>
    <template v-else-if="iconName === 'system'">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </template>
    <template v-else-if="iconName === 'ai'">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </template>
    <template v-else-if="iconName === 'treasury'">
      <path d="M6 7h12m0 0-3-3m3 3-3 3" />
      <path d="M18 17H6m0 0 3-3m-3 3 3 3" />
    </template>
    <template v-else-if="iconName === 'invoice'">
      <path d="M5 3h14a1 1 0 0 1 1 1v16l-2.5-1.5L15 20l-3-1.5L9 20l-2.5-1.5L4 20V4a1 1 0 0 1 1-1z" />
      <path d="M8 8h8M8 12h8M8 15.5h5" />
    </template>
    <template v-else-if="iconName === 'bizfin'">
      <path d="M12 3 3 7.5 12 12l9-4.5L12 3z" />
      <path d="M3 12l9 4.5 9-4.5" />
      <path d="M3 16.5 12 21l9-4.5" />
    </template>
    <template v-else-if="iconName === 'payroll'">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.2 7.8 12 11.2l2.8-3.4M9 12.2h6M9 15h6M12 11.2v5.8" />
    </template>
    <template v-else-if="iconName === 'ledger'">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <path d="M8.5 7h7M8.5 11h5" />
    </template>
    <template v-else-if="iconName === 'contract'">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </template>
    <template v-else-if="iconName === 'project'">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M15 4v10" />
    </template>
    <template v-else-if="iconName === 'workbench'">
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="5.5" rx="1.5" />
      <rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </template>
    <template v-else-if="iconName === 'report'">
      <path d="M3 3v18h18" />
      <path d="M7 16v-4M12 16V8M17 16v-6" />
    </template>
    <template v-else>
      <path d="M3 7a2 2 0 0 1 2-2h4.6a2 2 0 0 1 1.6.8l1.2 1.6a1 1 0 0 0 .8.4H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
    </template>
  </svg>
</template>

<style scoped>
.hx-menu-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
