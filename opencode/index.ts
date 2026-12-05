// OpenCode plugin that registers this repository's skills and the read-only
// review agent from one checkout, so `plugins` in opencode.json replaces the
// symlink install for OpenCode. The catalog stays the single source of truth;
// nothing is copied or generated at load time.
//
// Install (one method per client):
//   { "plugins": ["/absolute/path/to/skills"] }                          // global: every skill
//   { "plugins": [{ "package": "github:juninmd/skills",
//                   "options": { "plugins": ["juninmd-web"] } }] }       // one or more contexts
// or `opencode plugin add github:juninmd/skills`.
//
// `options.plugins` takes context ids from opencode/contexts.json (`juninmd-web`
// or `juninmd-web@skills`); empty means the global plugin. Global XOR context:
// combining `juninmd` with a context throws instead of loading skills twice.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { Plugin, Skill } from "@opencode/plugin";
import { loadCatalog, selectSkills } from "./catalog.mjs";

const AGENTS_ROOT = fileURLToPath(new URL("../.agents/", import.meta.url));
const CONTEXTS = JSON.parse(fs.readFileSync(new URL("./contexts.json", import.meta.url), "utf8"));

export default Plugin.define({
  id: "juninmd.skills",
  async setup(ctx) {
    const catalog = loadCatalog(AGENTS_ROOT);
    const skills = selectSkills(catalog.skills, CONTEXTS, ctx.options?.plugins);
    const { agents } = catalog;

    await ctx.skill.transform((editor) => {
      for (const skill of skills) {
        const definition = {
          id: Skill.ID.make(skill.id),
          name: Skill.Name.make(skill.name),
          description: skill.description,
          path: Skill.Info.fields.path.make(skill.path),
          content: skill.content,
          autoinvoke: true,
        };
        // Another install method may already own this id; updating keeps
        // descriptions and bodies in step instead of failing on a duplicate.
        if (editor.get(definition.id)) {
          editor.update(definition.id, (info) => {
            info.name = definition.name;
            info.description = definition.description;
            info.path = definition.path;
            info.content = definition.content;
            info.autoinvoke = true;
          });
        } else {
          editor.add(definition);
        }
      }
    });

    await ctx.agent.transform((editor) => {
      for (const agent of agents) {
        editor.update(agent.id, (info) => {
          info.description = agent.description;
          info.mode = agent.mode;
          info.system = agent.system;
          if (agent.permissions) info.permissions = agent.permissions;
        });
      }
    });
  },
});
