<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Plus, Trash2, Copy, GripVertical, Pencil } from 'lucide-vue-next'
import { foodSourceUrl } from '../data/foods.js'
import { useAppStore } from '../stores/app.js'
import { localDate, uid, clone, dailyStats } from '../services/domain.js'
import NutritionEntryForm from '../components/NutritionEntryForm.vue'
import EnergyStats from '../components/EnergyStats.vue'
const store = useAppStore(),
  { t, n } = useI18n(),
  route = useRoute(),
  router = useRouter(),
  date = ref(localDate(new Date(), store.data.settings.timeZone)),
  form = ref(route.query.new === '1'),
  editing = ref(null)
const mealSlots = ['breakfast', 'lunch', 'dinner', 'snack']
const mealGrid = ref(null)
const drag = ref(null)
const moveEntryId = ref(null)
const mealSelect = ref(null)
const moveMessage = ref('')
let pointer = null
let frame = 0
let suppressClick = false
const meals = computed(() => store.data.meals.filter((m) => m.date === date.value)),
  stats = computed(() => dailyStats(store.data, date.value)),
  status = computed(() => store.data.days[date.value] || {})
function update(k, v) {
  store.data.days[date.value] = { ...status.value, [k]: v }
  if (k === 'noExercise' && v) store.data.days[date.value].exerciseComplete = true
}
function openEntry(entry=null){editing.value=entry;form.value=true}
onMounted(() => { if (route.query.new === '1') router.replace('/nutrition') })
async function save(m) {
  const i = store.data.meals.findIndex((x) => x.id === m.id)
  if (i < 0) store.data.meals.push(m)
  else store.data.meals[i] = m
  try {
    await store.persist()
    form.value = false
    editing.value = null
  } catch {}
}
function remove(id) {
  if (confirm(t('confirmDelete'))) store.data.meals = store.data.meals.filter((m) => m.id !== id)
}
async function moveMeal(id, slot) {
  const entry = meals.value.find((item) => item.id === id)
  if (!entry || !mealSlots.includes(slot) || entry.meal === slot) return
  moveMessage.value = ''
  entry.meal = slot
  try {
    await store.persist()
    if (entry.date === date.value && entry.meal === slot) {
      moveMessage.value = t('mealMoved', { name: entry.name, meal: t(slot) })
    }
  } catch {}
}
async function showMealPicker(event, entry) {
  if (event.detail && suppressClick) {
    suppressClick = false
    return
  }
  moveEntryId.value = entry.id
  await nextTick()
  mealSelect.value?.[0]?.focus()
}
function startDrag(event, entry) {
  if (!event.isPrimary || event.button !== 0 || pointer) return
  suppressClick = false
  pointer = { id: event.pointerId, entry, x: event.clientX, y: event.clientY }
  event.currentTarget.setPointerCapture(event.pointerId)
}
function mealAt(x, y) {
  const panel = document.elementFromPoint(x, y)?.closest('[data-meal-slot]')
  return panel && mealGrid.value?.contains(panel) ? panel.dataset.mealSlot : null
}
function trackDrag(event) {
  if (event.pointerId !== pointer?.id) return
  const { clientX: x, clientY: y } = event
  if (!drag.value && Math.hypot(x - pointer.x, y - pointer.y) < 6) return
  if (!drag.value) {
    moveEntryId.value = null
    suppressClick = true
    frame = requestAnimationFrame(scrollDuringDrag)
  }
  drag.value = { entry: pointer.entry, x, y, target: mealAt(x, y) }
}
function scrollDuringDrag() {
  const state = drag.value
  if (!state) return
  const edge = 72
  const distance = state.y < edge
    ? state.y - edge
    : Math.max(0, state.y - (window.innerHeight - edge))
  if (distance) {
    window.scrollBy(0, Math.max(-18, Math.min(18, distance / 4)))
    state.target = mealAt(state.x, state.y)
  }
  frame = requestAnimationFrame(scrollDuringDrag)
}
function cancelDrag(event) {
  if (event && event.pointerId !== pointer?.id) return
  pointer = null
  drag.value = null
  cancelAnimationFrame(frame)
}
function finishDrag(event) {
  if (event.pointerId !== pointer?.id) return
  const entry = drag.value?.entry
  cancelDrag()
  if (entry) moveMeal(entry.id, mealAt(event.clientX, event.clientY))
}
watch(date, () => {
  cancelDrag()
  moveEntryId.value = null
  moveMessage.value = ''
})
onBeforeUnmount(() => cancelDrag())
function copy(meal) {
  meals.value
    .filter((m) => m.meal === meal)
    .forEach((m) => store.data.meals.push({ ...clone(m), id: uid() }))
}
</script>
<template>
  <div class="page-heading">
    <h1>{{ t('nutrition') }}</h1>
    <button
      class="button primary"
      @click="openEntry()"
    >
      <Plus :size="18" />{{ t('logMeal') }}
    </button>
  </div>
  <label class="date-input">{{ t('date') }}<input type="date" v-model="date" required /></label>
  <div class="metric-grid nutrition-metrics">
    <article class="metric-card">
      <span class="muted">{{ t('intake') }}</span>
      <div class="metric-number">
        {{ n(stats.consumed, { maximumFractionDigits: 0 }) }}<small>kcal</small>
      </div>
    </article>
    <article class="metric-card">
      <span class="muted">{{ t('protein') }}</span>
      <div class="metric-number">
        {{ stats.protein === null ? '—' : n(stats.protein, { maximumFractionDigits: 1 })
        }}<small>g</small>
      </div>
    </article>
    <article class="metric-card">
      <span class="muted">{{ t('carbs') }}</span>
      <div class="metric-number">
        {{ stats.carbs === null ? '—' : n(stats.carbs, { maximumFractionDigits: 1 })
        }}<small>g</small>
      </div>
    </article>
    <article class="metric-card">
      <span class="muted">{{ t('balance') }}</span>
      <div class="metric-number">
        {{ stats.balance === null ? '—' : n(stats.balance, { maximumFractionDigits: 0 })
        }}<small>kcal</small>
      </div>
    </article>
  </div>
  <div ref="mealGrid" class="meal-grid">
    <section
      v-for="meal in mealSlots"
      :key="meal"
      class="panel meal-panel"
      :data-meal-slot="meal"
      :class="{ 'meal-drop-target': drag?.target === meal && drag.entry.meal !== meal }"
    >
      <div class="section-heading">
        <h3>{{ t(meal) }}</h3>
        <button
          :aria-label="t('copyMeal')"
          @click="copy(meal)"
          :disabled="!meals.some((m) => m.meal === meal)"
        >
          <Copy :size="17" />
        </button>
      </div>
      <p v-if="!meals.some((m) => m.meal === meal)" class="muted">
        {{ t('noMeals') }}
      </p>
      <article
        v-for="m in meals.filter((m) => m.meal === meal)"
        :key="m.id"
        class="meal-row"
        :class="{ 'meal-drag-source': drag?.entry.id === m.id }"
      >
        <button
          type="button"
          class="meal-drag-handle"
          :aria-label="t('moveMeal', { name: m.name })"
          :title="t('moveMeal', { name: m.name })"
          @pointerdown="startDrag($event, m)"
          @pointermove="trackDrag"
          @pointerup="finishDrag"
          @pointercancel="cancelDrag"
          @lostpointercapture="cancelDrag"
          @click="showMealPicker($event, m)"
        >
          <GripVertical :size="16" />
        </button>
        <div>
          <b>{{ m.name }}</b>
          <p>{{ n(m.kcal, { maximumFractionDigits: 0 }) }} kcal</p>
        </div>
        <button
          :aria-label="t('edit')"
          @click="openEntry(m)"
        >
          <Pencil :size="16" /></button
        ><button :aria-label="t('delete')" @click="remove(m.id)">
          <Trash2 :size="16" />
        </button>
        <select
          v-if="moveEntryId === m.id"
          ref="mealSelect"
          class="meal-picker"
          :aria-label="t('moveMeal', { name: m.name })"
          :value="meal"
          @change="moveMeal(m.id, $event.target.value); moveEntryId = null"
          @blur="moveEntryId = null"
          @keydown.esc.stop="moveEntryId = null"
        >
          <option v-for="slot in mealSlots" :key="slot" :value="slot">{{ t(slot) }}</option>
        </select>
      </article>
    </section>
  </div>
  <Teleport to="body">
    <div
      v-if="drag"
      class="meal-drag-preview"
      :style="{ left: drag.x + 12 + 'px', top: drag.y + 12 + 'px' }"
      aria-hidden="true"
    >{{ drag.entry.name }}</div>
  </Teleport>
  <p v-if="moveMessage" class="small muted" role="status">{{ moveMessage }}</p>
  <section class="panel completeness">
    <label v-for="k in ['foodComplete', 'exerciseComplete', 'noExercise']" :key="k" class="checkbox"
      ><input type="checkbox" :checked="status[k]" @change="update(k, $event.target.checked)" />{{
        t(k)
      }}</label
    >
  </section>
  <p class="muted small">
    {{ t('foodSource') }}
    <a :href="foodSourceUrl" target="_blank" rel="noopener noreferrer">{{ t('foodSourceTitle') }}</a>
  </p>
  <EnergyStats />
  <div v-if="form" class="modal-overlay" @click.self="form = false">
    <section class="modal compact" role="dialog" aria-modal="true" :aria-label="t('logMeal')">
      <NutritionEntryForm
        :key="editing?.id || 'new'"
        :date="date"
        :entry="editing"
        @save="save"
        @cancel="form = false"
      />
    </section>
  </div>
</template>

<style scoped>
.meal-row {
  position: relative;
}
.meal-drag-handle {
  padding: 8px 4px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.meal-drag-source {
  opacity: 0.55;
}
.meal-drop-target {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
.meal-drag-preview {
  position: fixed;
  z-index: 100;
  max-width: min(14rem, 55vw);
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--color-accent);
  color: var(--color-accent-text);
  pointer-events: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meal-picker {
  position: absolute;
  z-index: 1;
  inset-inline-start: 0;
  top: 100%;
  width: max-content;
}
</style>
