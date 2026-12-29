<script setup lang="ts">
import { Monitor, Moon, Sunny } from '@element-plus/icons-vue'
import { useId } from 'vue'
import { MOTION_OPTIONS, DENSITY_OPTIONS, usePreferences } from '../preferences'

const uid=useId()
const prefs = usePreferences()
const modes = [
  { value: 'light', label: '明亮', icon: Sunny },
  { value: 'dark', label: '黑暗', icon: Moon },
  { value: 'system', label: '跟随系统', icon: Monitor },
] as const
</script>

<template>
  <div class="display-prefs">
    <fieldset>
      <legend>界面配色</legend>
      <div class="choices">
        <label v-for="mode in modes" :key="mode.value">
          <input
            type="radio"
            :name="uid+'-color-mode'"
            :value="mode.value"
            :checked="prefs.colorMode === mode.value"
            @change="prefs.saveColorMode(mode.value)"
          />
          <component :is="mode.icon" aria-hidden="true" />
          {{ mode.label }}
        </label>
      </div>
    </fieldset>
    <fieldset>
      <legend>表格密度</legend>
      <div class="choices">
        <label v-for="(option, i) in DENSITY_OPTIONS" :key="option.value">
          <input
            type="radio"
            :name="uid+'-grid-density'"
            :value="option.value"
            :checked="prefs.globalDensity === option.value"
            @change="prefs.saveDensity(option.value)"
          />
          <svg viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path :d="`M1 ${5 - i * 2}h14 M1 8h14 M1 ${11 + i * 2}h14`" />
          </svg>
          {{ option.label }}
        </label>
      </div>
    </fieldset>
    <fieldset>
      <legend>界面动效</legend>
      <div class="choices motion">
        <label v-for="item in MOTION_OPTIONS" :key="item.value">
          <input type="radio" :name="uid+'-motion'" :value="item.value" :checked="prefs.motion===item.value"
            @change="prefs.saveMotion(item.value)" />
          {{ item.label }}
        </label>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.display-prefs {
  display: grid;
  gap: 12px;
  padding: 6px 9px;
}
fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  padding: 0 0 5px;
  color: var(--t2);
  font-size: 12px;
  font-weight: 500;
}
.choices {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 3px;
  gap: 2px;
  background: var(--bg-ctrl);
  border-radius: 8px;
}
.choices.motion {grid-template-columns: 1.4fr 1fr 1fr 1fr}
label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--t2);
  cursor: pointer;
  white-space: nowrap;
}
label:hover { color: var(--t1); }
label:has(:checked) {
  background: var(--bg);
  color: var(--blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--sep), var(--shadow-sm);
}
label:has(:focus-visible) { outline: 2px solid var(--blue); }
svg { width: 15px; height: 15px; }
input {
  position: absolute;
  inset: 0;
  margin: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  opacity: 0;
}
</style>
