# Routing playground

Type a request in English or Portuguese and see which skills the offline router ranks first. It uses the same scorer as `pnpm run evals`, so a skill that never shows up here will not win in CI either.

<script setup>
import { ref, computed } from 'vue'
import { data as skills } from '../.vitepress/skills.data.mts'
import { buildIndex, rankSkills } from '../../.agents/tools/skill-router.mjs'

const query = ref('the CI job keeps failing on the PR')
const index = buildIndex(skills)
const byName = new Map(skills.map((skill) => [skill.name, skill]))
const results = computed(() =>
  rankSkills(query.value, index)
    .filter((row) => row.score > 0)
    .slice(0, 3)
    .map((row) => ({ ...row, description: byName.get(row.name).description })),
)
</script>

<label for="router-query"><strong>What do you need?</strong></label>

<input id="router-query" v-model="query" type="text" style="width:100%;min-height:44px;padding:8px 12px;margin:8px 0 16px;border:1px solid var(--vp-c-divider);border-radius:8px;background:var(--vp-c-bg-soft);color:var(--vp-c-text-1)" />

<div aria-live="polite">
  <p v-if="!results.length">No skill matches. Try other words.</p>
  <div v-for="(row, i) in results" :key="row.name" style="padding:12px;margin:8px 0;border:1px solid var(--vp-c-divider);border-radius:8px">
    <strong>{{ i + 1 }}. {{ row.name }}</strong> <small>score {{ row.score.toFixed(2) }}</small>
    <p style="margin:4px 0">{{ row.description }}</p>
    <code>.agents/skills/{{ row.name }}/SKILL.md</code>
  </div>
</div>
