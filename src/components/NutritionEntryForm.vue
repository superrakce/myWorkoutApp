<script setup>
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { findFood, foodSourceId, searchFoods } from '../data/foods.js'
import { uid, intake } from '../services/domain.js'
import MealPhotoEstimate from './MealPhotoEstimate.vue'
const props = defineProps({
    date: { type: String, required: true },
    entry: Object,
  }),
  emit = defineEmits(['save', 'cancel']),
  { t, n, locale } = useI18n(),
  search = ref(''),
  selected = ref('custom'),
  name = ref(props.entry?.name || ''),
  mode = ref(props.entry ? 'total' : 'grams'),
  amount = ref(100),
  serving = ref(100),
  kcal = ref(props.entry?.kcal || 0),
  protein = ref(props.entry?.protein ?? ''),
  carbs = ref(props.entry?.carbs ?? ''),
  fat = ref(props.entry?.fat ?? ''),
  meal = ref(props.entry?.meal || 'breakfast'),
  photoMode = ref(false),
  photoDraft = ref(null)
const resultLimit = 50
const results = computed(() => searchFoods(search.value))
const food = computed(() => findFood(selected.value))
const visible = computed(() => {
  const shown = results.value.slice(0, resultLimit)
  if (food.value && !shown.includes(food.value)) return [food.value, ...shown]
  return shown
})
const total = computed(() =>
  intake(
    Number(food.value?.kcal ?? kcal.value),
    Number(amount.value),
    mode.value,
    Number(serving.value),
  ),
)
const scale = computed(() =>
  mode.value === 'total'
    ? 1
    : mode.value === 'grams'
      ? amount.value / 100
      : (amount.value * serving.value) / 100,
)
function foodName(entry) {
  return entry.name[locale.value] ?? entry.name['zh-TW']
}
function catalogNutrient(key) {
  const value = food.value[key]
  return value == null ? '—' : n(value * scale.value, { maximumFractionDigits: 1 })
}
function save() {
  if (photoMode.value) {
    const draft = photoDraft.value
    if (!draft) return
    emit('save', {
      id: uid(),
      date: props.date,
      meal: meal.value,
      name: draft.name,
      foodId: null,
      snapshot: { items: draft.items, kcal: draft.kcal, mode: 'total' },
      amount: draft.grams,
      mode: 'total',
      kcal: draft.kcal,
      protein: draft.protein,
      carbs: draft.carbs,
      fat: draft.fat,
      source: 'photo-ai',
    })
    return
  }
  const f = food.value
  emit('save', {
    id: props.entry?.id || uid(),
    date: props.date,
    meal: meal.value,
    name: f ? foodName(f) : name.value,
    foodId: f?.id || null,
    snapshot: f ? { ...f, source: foodSourceId } : { kcal: kcal.value, mode: mode.value },
    amount: amount.value,
    mode: mode.value,
    kcal: total.value,
    ...Object.fromEntries(
      ['protein', 'carbs', 'fat'].map((k, i) => {
        const value = f ? f[k] : [protein, carbs, fat][i].value
        return [k, value === '' || value == null ? null : Number(value) * scale.value]
      }),
    ),
    source: f ? foodSourceId : 'user',
  })
}
</script>
<template>
  <form class="nutrition-form" @submit.prevent="save">
    <h2>{{ t(entry ? 'edit' : 'logMeal') }}</h2>
    <MealPhotoEstimate
      v-if="!entry"
      :photo-mode="photoMode"
      @start="photoMode = true"
      @draft="photoDraft = $event"
      @manual="photoMode = false"
    />
    <label
      >{{ t('meal')
      }}<select v-model="meal">
        <option v-for="m in ['breakfast', 'lunch', 'dinner', 'snack']" :key="m" :value="m">
          {{ t(m) }}
        </option>
      </select></label
    >
    <template v-if="!photoMode">
      <label>{{ t('foodSearch') }}<input v-model="search" :placeholder="t('foodSearch')" /></label>
      <p v-if="results.length > resultLimit" class="small muted">{{ t('foodSearchLimit', { count: resultLimit }) }}</p>
      <p v-else-if="!results.length" class="small muted">{{ t('foodSearchEmpty') }}</p>
      <label
        >{{ t('food')
        }}<select v-model="selected" @change="mode = 'grams'">
          <option value="custom">{{ t('customFood') }}</option>
          <option v-for="f in visible" :key="f.id" :value="f.id">
            {{ foodName(f) }} · {{ f.kcal }} kcal / 100 g · {{ f.code }}
          </option>
        </select></label
      >
      <p v-if="food" class="small muted">{{ t('foodEdibleWeight') }}</p>
      <template v-else
        ><label>{{ t('name') }}<input v-model.trim="name" required maxlength="120" /></label
        ><label
          >{{ t('calories')
          }}<input
            type="number"
            min="0"
            max="100000"
            step="0.1"
            v-model.number="kcal"
            required /></label></template
      ><label
        >{{ t('mode')
        }}<select v-model="mode">
          <option value="grams">{{ t('per100') }}</option>
          <option value="servings">{{ t('servings') }}</option>
          <option v-if="!food" value="total">{{ t('totalKcal') }}</option>
        </select></label
      ><label v-if="mode !== 'total'"
        >{{ t(mode === 'grams' ? 'grams' : 'servings')
        }}<input type="number" min="0.1" step="0.1" v-model.number="amount" required /></label
      ><label v-if="mode === 'servings'"
        >{{ t('servingGrams')
        }}<input type="number" min="0.1" step="0.1" v-model.number="serving" required
      /></label>
      <div v-if="food" class="form-grid three" data-testid="catalog-nutrients">
        <output v-for="key in ['protein', 'carbs', 'fat']" :key="key"
          >{{ t(key) }} · {{ catalogNutrient(key) }}</output
        >
      </div>
      <div v-else class="form-grid three">
        <label
          >{{ t('protein')
          }}<input
            type="number"
            min="0"
            step="0.1"
            v-model="protein"
            :placeholder="t('optional')" /></label
        ><label
          >{{ t('carbs')
          }}<input
            type="number"
            min="0"
            step="0.1"
            v-model="carbs"
            :placeholder="t('optional')" /></label
        ><label
          >{{ t('fat')
          }}<input type="number" min="0" step="0.1" v-model="fat" :placeholder="t('optional')"
        /></label>
      </div>
      <p class="entry-total">{{ Math.round(total) }} <small>kcal</small></p>
    </template>
    <div class="form-actions">
      <button type="button" @click="$emit('cancel')">{{ t('cancel') }}</button><button
        class="button primary"
        :disabled="photoMode && !photoDraft"
      >
        {{ t('save') }}
      </button>
    </div>
  </form>
</template>
