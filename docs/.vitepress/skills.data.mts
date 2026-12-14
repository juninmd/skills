import path from 'node:path'
import { listSkills } from '../../.agents/tools/skill-metadata.mjs'

export interface SkillRow { name: string; description: string }
declare const data: SkillRow[]
export { data }

// Build-time loader: the playground ranks the same name + description pairs the router sees.
export default {
  watch: ['../../.agents/skills/*/SKILL.md'],
  load(): SkillRow[] {
    return listSkills(path.resolve(__dirname, '../../.agents/skills')).map((skill: any) => ({
      name: skill.name,
      description: String(skill.metadata.description ?? '').replace(/\s+/g, ' ').trim(),
    }))
  },
}
