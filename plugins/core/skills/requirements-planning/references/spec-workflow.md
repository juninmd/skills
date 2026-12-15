# Spec-First Design Workflow

Detailed procedures for creating validated design and implementation plans.

## Spec or no spec

- **Complex new project — [@trq212](https://x.com/trq212/status/2132202069406994826):** write a detailed spec and ask the model to interview you. Iterate interactive HTML mockups covering core flows and design until they feel good; give the agent that context, break down the work, and build piece by piece. Iterate; if it diverges too much, throw it out and restart with what you learned. One-shotting from a spec or prompt is still bad.
- **Fluid discovery — [@poteto](https://x.com/poteto/status/2132243920314872156):** skip the spec and stay fluid; reach the first tangible thing you can give critical feedback on, because building reveals what you want.
- **First-prompt path — [Addy Osmani](https://x.com/addyosmani/status/2132737146096353512):** describe the feeling and priorities, not frameworks or physics engines, so the agent can make decisions. Ask for the whole build, then ask for it 5-10x better. If you cannot write that paragraph, have the agent interview you and write up the answers ([grill-me.md](grill-me.md)); sort out unanswered questions before it builds.

## 1. Inspect Context
- Read project instructions, relevant files, patterns, and tests.
- Identify constraints: API, data model, UX, security, performance, compatibility.
- Narrow the topic to the first independently shippable slice.

## 2. Clarify and Decide
- Ask only concise, must-have questions.
- Prefer assumption-based decisions over open-ended placeholders.
- Select exactly one approach; avoid presenting multiple alternatives.

## 3. Writing the Spec
Draft path: `<tmpdir>/starting-dev/<session-id>/YYYY-MM-DD-<topic>-design.md`; only the accepted spec goes to `docs/specs/` or the tracker.
- Use local date and kebab-case topic.
- Include: Request, Context, Chosen Design, Scope (In/Out), File Structure, Data Flow.

## 4. Transition to Implementation
- Use the spec as the single source of truth.
- Delete the temporary spec immediately after implementation completes.
