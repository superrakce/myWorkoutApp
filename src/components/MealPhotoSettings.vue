<script setup>
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '../stores/app.js'
import { loadPuter } from '../services/mealPhotoAi.js'

const { t } = useI18n()
const store = useAppStore()
const puter = shallowRef()
const signedIn = ref(false)
const busy = ref(false)
const error = ref('')
const enabled = computed(() => store.data.settings.puterMealPhoto === true)
const connected = computed(() => enabled.value && signedIn.value)

async function prepare() {
  busy.value = true
  error.value = ''
  try {
    puter.value = await loadPuter()
    signedIn.value = puter.value.auth.isSignedIn()
  } catch {
    error.value = 'mealPhotoUnavailable'
  } finally {
    busy.value = false
  }
}

async function connect() {
  busy.value = true
  error.value = ''
  try {
    if (!signedIn.value) await puter.value.auth.signIn()
    signedIn.value = puter.value.auth.isSignedIn()
    if (!signedIn.value) throw Error()
    store.data.settings.puterMealPhoto = true
    await store.persist()
  } catch {
    error.value = 'mealPhotoConnectFailed'
  } finally {
    busy.value = false
  }
}

async function disconnect() {
  busy.value = true
  error.value = ''
  try {
    store.data.settings.puterMealPhoto = false
    await store.persist()
    await puter.value?.auth.signOut()
    signedIn.value = false
  } catch {
    error.value = 'mealPhotoDisconnectFailed'
  } finally {
    busy.value = false
  }
}

onMounted(prepare)
</script>

<template>
  <section class="panel" aria-labelledby="meal-ai-settings">
    <h2 id="meal-ai-settings">{{ t('mealPhotoSettings') }}</h2>
    <p class="muted">{{ t('mealPhotoPrivacy') }}</p>
    <p v-if="connected && !busy && !error" role="status">{{ t('mealPhotoConnected') }}</p>
    <p v-else-if="enabled && puter && !signedIn && !busy" role="status">{{ t('mealPhotoReconnect') }}</p>
    <p v-if="error" class="error" role="alert">{{ t(error) }}</p>
    <button v-if="connected" class="button soft" type="button" :disabled="busy" @click="disconnect">
      {{ t('mealPhotoDisconnect') }}
    </button>
    <button
      v-else
      class="button soft"
      type="button"
      :disabled="busy"
      @click="puter ? connect() : prepare()"
    >
      {{ t(!busy && !puter ? 'retry' : 'mealPhotoConnect') }}
    </button>
  </section>
</template>
