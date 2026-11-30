<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { Camera } from 'lucide-vue-next'
import { useAppStore } from '../stores/app.js'
import {
  analyzeMealPhoto,
  completeOpenRouter,
  connectOpenRouter,
  disconnectOpenRouter,
  hasOpenRouterReturn,
  hasOpenRouterSession,
  loadPuter,
  prepareMealPhoto,
} from '../services/mealPhotoAi.js'

const props = defineProps({ date: { type: String, required: true } })
const emit = defineEmits(['apply'])
const { t, locale } = useI18n()
const scope = useAppStore().scope
const opened = ref(hasOpenRouterReturn())
const provider = ref(opened.value ? 'openrouter' : '')
const puter = shallowRef()
const connected = ref(hasOpenRouterSession(scope))
const image = ref('')
const estimate = ref()
const busy = ref(false)
const error = ref('')
const lifetime = new AbortController()

function showError(cause, fallback = 'mealPhotoFailed') {
  if (lifetime.signal.aborted) return
  error.value = /^mealPhoto[A-Za-z]+$/.test(cause?.message) ? cause.message : fallback
}

async function selectProvider() {
  estimate.value = undefined
  error.value = ''
  connected.value = provider.value === 'openrouter' && hasOpenRouterSession(scope)
  if (provider.value !== 'puter') return
  busy.value = true
  try {
    puter.value = await loadPuter()
    connected.value = puter.value.auth.isSignedIn()
  } catch (cause) {
    showError(cause)
  } finally {
    busy.value = false
  }
}

async function connect() {
  busy.value = true
  error.value = ''
  try {
    if (provider.value === 'openrouter') {
      await connectOpenRouter(scope, props.date)
      return
    }
    if (!puter.value) throw Error('mealPhotoUnavailable')
    await puter.value.auth.signIn()
    connected.value = puter.value.auth.isSignedIn()
    if (!connected.value) throw Error('mealPhotoAuth')
  } catch (cause) {
    showError(cause, 'mealPhotoAuth')
  } finally {
    busy.value = false
  }
}

async function disconnect() {
  busy.value = true
  error.value = ''
  try {
    if (provider.value === 'puter') await puter.value.auth.signOut()
    else disconnectOpenRouter(scope)
    connected.value = false
    estimate.value = undefined
  } catch (cause) {
    showError(cause)
  } finally {
    busy.value = false
  }
}

async function selectPhoto(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  busy.value = true
  error.value = ''
  image.value = ''
  estimate.value = undefined
  try {
    image.value = await prepareMealPhoto(file)
  } catch (cause) {
    showError(cause, 'mealPhotoInvalid')
  } finally {
    busy.value = false
  }
}

async function analyze() {
  busy.value = true
  error.value = ''
  estimate.value = undefined
  let timer
  try {
    if (!navigator.onLine) throw Error('mealPhotoOffline')
    estimate.value = await Promise.race([
      analyzeMealPhoto({
        provider: provider.value,
        puter: puter.value,
        scope,
        image: image.value,
        locale: locale.value,
        signal: lifetime.signal,
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('mealPhotoFailed')), 46_000)
      }),
    ])
  } catch (cause) {
    if (provider.value === 'openrouter') connected.value = hasOpenRouterSession(scope)
    if (provider.value === 'puter' && cause?.error === 'insufficient_funds') {
      showError(Error('mealPhotoQuota'))
    } else showError(cause)
  } finally {
    clearTimeout(timer)
    busy.value = false
  }
}

function apply() {
  emit('apply', estimate.value)
  estimate.value = undefined
  image.value = ''
  opened.value = false
}

onMounted(async () => {
  if (!hasOpenRouterReturn()) return
  busy.value = true
  try {
    await completeOpenRouter(scope, lifetime.signal)
    connected.value = true
  } catch (cause) {
    showError(cause)
  } finally {
    busy.value = false
  }
})
onBeforeUnmount(() => lifetime.abort())
</script>

<template>
  <section class="meal-photo">
    <button
      class="button soft"
      type="button"
      :aria-expanded="opened"
      :disabled="busy"
      @click="opened = !opened"
    >
      <Camera :size="17" />{{ t('mealPhotoOpen') }}
    </button>
    <div v-if="opened" class="photo-controls">
      <label>
        {{ t('mealPhotoProvider') }}
        <select v-model="provider" :disabled="busy" @change="selectProvider">
          <option value="" disabled>{{ t('mealPhotoChooseProvider') }}</option>
          <option value="puter">Puter.js</option>
          <option value="openrouter">OpenRouter</option>
        </select>
      </label>
      <p class="muted small">{{ t('mealPhotoPrivacy') }}</p>
      <div v-if="provider" class="photo-actions">
        <button
          v-if="!connected"
          type="button"
          class="button soft"
          :disabled="busy"
          @click="provider === 'puter' && !puter ? selectProvider() : connect()"
        >
          {{ t(provider === 'puter' && !puter ? 'retry' : 'mealPhotoConnect') }}
        </button>
        <template v-else>
          <span role="status">{{ t('mealPhotoConnected') }}</span>
          <button type="button" class="button soft" :disabled="busy" @click="disconnect">
            {{ t('mealPhotoDisconnect') }}
          </button>
        </template>
      </div>
      <div v-if="connected" class="photo-controls">
        <div class="photo-actions">
          <label class="photo-file button soft">
            {{ t('mealPhotoCamera') }}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              :disabled="busy"
              @change="selectPhoto"
            />
          </label>
          <label class="photo-file button soft">
            {{ t('mealPhotoPick') }}
            <input type="file" accept="image/*" :disabled="busy" @change="selectPhoto" />
          </label>
        </div>
        <img v-if="image" :src="image" :alt="t('mealPhotoPreview')" />
        <button v-if="image" type="button" class="button primary" :disabled="busy" @click="analyze">
          {{ t('mealPhotoAnalyze') }}
        </button>
      </div>
      <p v-if="busy" role="status">{{ t('mealPhotoWorking') }}</p>
      <p v-if="error" class="error" role="alert">{{ t(error) }}</p>
      <div v-if="estimate" class="photo-controls">
        <strong>{{ estimate.name }} · {{ estimate.kcal }} kcal</strong>
        <ul>
          <li v-for="(item, index) in estimate.items" :key="index">
            {{ item.name }} · {{ item.grams }} g · {{ item.kcal }} kcal
          </li>
        </ul>
        <p class="small muted">{{ t('mealPhotoEstimate') }} {{ estimate.note }}</p>
        <button class="button soft" type="button" @click="apply">{{ t('mealPhotoApply') }}</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.meal-photo,
.photo-controls {
  display: grid;
  gap: 0.65rem;
  justify-items: start;
}
.photo-controls {
  width: 100%;
}
.photo-controls label,
.photo-controls select {
  max-width: 100%;
}
.photo-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.photo-file {
  position: relative;
  cursor: pointer;
}
.photo-file:focus-within {
  outline: 2px solid var(--color-accent);
}
.photo-file input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
.photo-controls p,
.photo-controls ul {
  margin: 0;
}
.photo-controls img {
  max-width: 100%;
  max-height: 180px;
  border-radius: 8px;
}
</style>
