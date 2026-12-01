<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Camera, Image } from 'lucide-vue-next'
import { useAppStore } from '../stores/app.js'
import {
  analyzeMealPhoto,
  loadPuter,
  prepareMealPhoto,
  scaleMealPhotoItem,
  summarizeMealPhoto,
} from '../services/mealPhotoAi.js'

defineProps({ photoMode: Boolean })
const emit = defineEmits(['start', 'draft', 'manual'])
const store = useAppStore()
const { t, n, locale } = useI18n()
const enabled = computed(() => store.data.settings.puterMealPhoto === true)
const busy = ref(false)
const error = ref('')
const estimate = ref()
const items = ref([])
const summary = computed(() => summarizeMealPhoto(items.value))
const rows = computed(() => items.value.map(scaleMealPhotoItem))
watch(summary, (value) => emit('draft', value), { flush: 'sync' })
let generation = 0

function clear() {
  generation++
  busy.value = false
  error.value = ''
  estimate.value = undefined
  items.value = []
}
function switchToManual() {
  clear()
  emit('manual')
}
function format(value) {
  return value == null ? '—' : n(value, { maximumFractionDigits: 1 })
}

async function selectPhoto(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file || busy.value || !enabled.value) return
  clear()
  const request = generation
  emit('start')
  busy.value = true
  let timeout
  let fallback = 'mealPhotoInvalid'
  try {
    if (!navigator.onLine) throw Error('mealPhotoOffline')
    const image = await prepareMealPhoto(file)
    fallback = 'mealPhotoFailed'
    const puter = await loadPuter()
    if (request !== generation) return
    const result = await Promise.race([
      analyzeMealPhoto(puter, image, locale.value),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Error('mealPhotoFailed')), 45_000)
      }),
    ])
    if (request === generation) {
      estimate.value = result
      items.value = result.items.map((item) => ({ ...item, weight: item.grams, included: true }))
    }
  } catch (cause) {
    if (request !== generation) return
    if (cause?.error === 'insufficient_funds') error.value = 'mealPhotoQuota'
    else if (['popup_blocked', 'auth_window_closed', 'auth_required'].includes(cause?.error))
      error.value = 'mealPhotoAuth'
    else error.value = /^mealPhoto[A-Za-z]+$/.test(cause?.message) ? cause.message : fallback
  } finally {
    clearTimeout(timeout)
    if (request === generation) busy.value = false
  }
}

onBeforeUnmount(() => {
  generation++
})
</script>

<template>
  <section class="meal-photo" :aria-busy="busy">
    <div class="photo-actions">
      <label class="photo-file button soft">
        <Camera :size="17" />{{ t('mealPhotoCamera') }}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          :disabled="busy || !enabled"
          @change="selectPhoto"
        />
      </label>
      <label class="photo-file button soft">
        <Image :size="17" />{{ t('mealPhotoPick') }}
        <input type="file" accept="image/*" :disabled="busy || !enabled" @change="selectPhoto" />
      </label>
    </div>
    <p v-if="!enabled || error === 'mealPhotoAuth'" class="small">
      <RouterLink to="/settings">{{ t('mealPhotoGoSettings') }}</RouterLink>
    </p>
    <p v-if="busy" role="status">{{ t('mealPhotoWorking') }}</p>
    <p v-if="error" class="error" role="alert">{{ t(error) }}</p>
    <div v-if="estimate" class="photo-result">
      <strong>{{ estimate.name }}</strong>
      <p class="small muted">{{ t('mealPhotoEstimate') }} {{ estimate.note }}</p>
      <ul class="photo-items">
        <li v-for="(item, i) in items" :key="i" class="photo-item">
          <label class="photo-include">
            <input v-model="item.included" type="checkbox" />
            {{ item.name }}
          </label>
          <label>
            {{ t('grams') }}
            <input
              v-model.number="item.weight"
              type="number"
              min="0.1"
              max="5000"
              step="0.1"
              :aria-label="t('mealPhotoWeight', { food: item.name })"
              :disabled="!item.included"
            />
          </label>
          <div v-if="rows[i]" class="small photo-values">
            <strong>{{ format(rows[i].kcal) }} kcal</strong>
            <span>{{ t('protein') }} {{ format(rows[i].protein) }}</span>
            <span>{{ t('carbs') }} {{ format(rows[i].carbs) }}</span>
            <span>{{ t('fat') }} {{ format(rows[i].fat) }}</span>
          </div>
        </li>
      </ul>
      <div v-if="summary" class="photo-values" aria-live="polite" data-testid="photo-totals">
        <strong>{{ t('mealPhotoTotal') }} {{ format(summary.kcal) }} kcal</strong>
        <span>{{ t('protein') }} {{ format(summary.protein) }}</span>
        <span>{{ t('carbs') }} {{ format(summary.carbs) }}</span>
        <span>{{ t('fat') }} {{ format(summary.fat) }}</span>
      </div>
      <p v-else class="small muted">{{ t('mealPhotoChooseItems') }}</p>
    </div>
    <button v-if="photoMode" type="button" class="button soft photo-manual" @click="switchToManual">
      {{ t('mealPhotoManual') }}
    </button>
  </section>
</template>

<style scoped>
.meal-photo {
  display: grid;
  gap: 0.5rem;
}
.photo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.meal-photo .photo-file {
  position: relative;
  display: inline-flex;
  cursor: pointer;
}
.photo-file:focus-within {
  outline: 2px solid var(--color-accent);
}
.photo-file:has(input:disabled) {
  opacity: 0.55;
  cursor: default;
}
.photo-file input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: inherit;
}
.meal-photo p,
.meal-photo ul {
  margin: 0;
}
.photo-result {
  display: grid;
  gap: 0.6rem;
}
.photo-items {
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.45rem;
}
.photo-item {
  padding: 0.6rem;
  border: 1px solid var(--color-divider);
  border-radius: 8px;
}
.meal-photo .photo-include {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.photo-include input {
  width: auto;
}
.photo-values {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 0.65rem;
}
.photo-manual {
  justify-self: start;
}
.meal-photo a {
  text-decoration: underline;
}
</style>
