<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ExternalLink, Search } from 'lucide-vue-next'
import { calistreeCatalog, calistreeSource } from '../data/calistree.js'

const { t, locale } = useI18n()
const route = useRoute()
const categories = ['plans', 'routines', 'exercises']
const pageSize = 30
const query = ref('')
const limit = ref(pageSize)
const kind = computed(() => categories.includes(route.query.kind) ? route.query.kind : 'plans')
const byPath = new Map(Object.values(calistreeCatalog).flat().map((item) => [item.path, item]))
const entry = computed(() => byPath.get(route.query.entry))
const detailsKind = computed(() => entry.value?.routines ? 'plans' : entry.value?.exercises ? 'routines' : kind.value)
const relatedKind = computed(() => detailsKind.value === 'plans' ? 'routines' : 'exercises')
const related = computed(() => entry.value?.[relatedKind.value] || [])
const result = computed(() => {
  const terms = query.value.toLowerCase().trim().split(/\s+/)
  return calistreeCatalog[kind.value].filter((item) => {
    const searchable = [item.name, item.zh, ...(item.equipment || [])].join(' ').toLowerCase()
    return terms.every((term) => searchable.includes(term))
  })
})
watch(kind, () => { query.value = '' })
watch([query, kind], () => { limit.value = pageSize })

function name(item) {
  return locale.value === 'zh-TW' ? item.zh || item.name : item.name
}
function libraryLink(category, path) {
  return { path: '/plans/calistree', query: { kind: category, ...(path ? { entry: path } : {}) } }
}
</script>

<template>
  <div class="page-heading">
    <h1>{{ t('calistreeLibrary') }}</h1>
    <RouterLink :to="kind === 'exercises' ? '/exercises' : '/plans'" class="button soft">
      {{ t(kind === 'exercises' ? 'exercises' : 'plans') }}
    </RouterLink>
  </div>
  <nav class="calistree-nav" :aria-label="t('calistreeLibrary')">
    <RouterLink
      v-for="category in categories"
      :key="category"
      :to="libraryLink(category)"
      :class="['button', category === kind ? 'primary' : 'soft']"
      :aria-current="category === kind ? 'page' : undefined"
    >{{ t(category === 'routines' ? 'calistreeRoutines' : category) }}</RouterLink>
  </nav>

  <section v-if="entry" class="panel calistree-detail">
    <RouterLink :to="libraryLink(kind)" class="text-button">{{ t('calistreeBack') }}</RouterLink>
    <h2>{{ name(entry) }}</h2>
    <p v-if="entry.weeks && entry.perWeek" class="muted">
      {{ t('calistreeSchedule', { weeks: entry.weeks, sessions: entry.perWeek }) }}
    </p>
    <p v-if="entry.minutes" class="muted">{{ t('calistreeMinutes', { count: entry.minutes }) }}</p>
    <p v-if="entry.summary" lang="en">{{ entry.summary }}</p>
    <p v-for="(note, index) in entry.notes" :key="index" lang="en">{{ note }}</p>
    <a :href="calistreeSource + entry.path" class="button soft" target="_blank" rel="noopener noreferrer">
      <ExternalLink :size="16" />{{ t('calistreeOriginal') }}
    </a>
    <template v-if="related.length">
      <h3>{{ t(relatedKind === 'routines' ? 'calistreeRoutines' : 'exercises') }}</h3>
      <ol>
        <li v-for="(path, index) in related" :key="index">
          <RouterLink v-if="byPath.has(path)" :to="libraryLink(relatedKind, path)">
            {{ name(byPath.get(path)) }}
          </RouterLink>
          <a v-else :href="calistreeSource + path" target="_blank" rel="noopener noreferrer">
            {{ t('calistreeOriginal') }}
          </a>
        </li>
      </ol>
      <p v-if="relatedKind === 'exercises'" class="muted small">{{ t('calistreeRoutineNote') }}</p>
    </template>
    <template v-if="entry.steps?.length">
      <h3>{{ t('steps') }}</h3>
      <ol lang="en"><li v-for="(step, index) in entry.steps" :key="index">{{ step }}</li></ol>
    </template>
    <template v-if="entry.tips?.length">
      <h3>{{ t('calistreeFormTips') }}</h3>
      <ul lang="en"><li v-for="(tip, index) in entry.tips" :key="index">{{ tip }}</li></ul>
    </template>
    <p v-if="entry.equipment?.length">{{ t('equipment') }} · <span lang="en">{{ entry.equipment.join(' · ') }}</span></p>
    <p v-if="entry.muscles?.length">{{ t('calistreeMuscles') }} · <span lang="en">{{ entry.muscles.join(' · ') }}</span></p>
  </section>
  <template v-else>
    <div class="search-box">
      <Search :size="20" />
      <input v-model="query" type="search" :aria-label="t('calistreeSearch')" :placeholder="t('calistreeSearch')" />
    </div>
    <p class="muted small">{{ t('calistreeCount', { count: result.length }) }}</p>
    <p v-if="!result.length" class="empty-state">{{ t('noResults') }}</p>
    <ul v-else class="panel calistree-list">
      <li v-for="item in result.slice(0, limit)" :key="item.path">
        <RouterLink :to="libraryLink(kind, item.path)">{{ name(item) }}</RouterLink>
      </li>
    </ul>
    <button v-if="result.length > limit" type="button" class="button soft" @click="limit += pageSize">
      {{ t('calistreeMore') }}
    </button>
  </template>
</template>

<style scoped>
.calistree-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}
.calistree-detail {
  max-width: 780px;
}
.calistree-detail h3 {
  margin-top: 24px;
}
.calistree-detail li {
  margin-block: 6px;
}
.calistree-list {
  list-style: none;
  margin-block: 0 16px;
}
.calistree-list li + li {
  border-top: 1px solid var(--color-divider);
}
.calistree-list a {
  display: block;
  color: var(--color-text);
  padding-block: 10px;
}
.calistree-list a:hover,
.calistree-detail li a:hover {
  color: var(--color-accent);
}
</style>
