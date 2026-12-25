# Python Learning Channel with Improving Agents

Status: An offline creator/reviewer/manager prototype and walkable 3D virtual cat office are implemented; see README.md for commands and limits. The studio includes ergonomic workstations, matcha mugs, cat trees, couch seating, and a planning board driven by real workflow events. Channel research, demand validation, paid model integration, video rendering, and publishing are still pending.

## Virtual office

- Give the creator, reviewer, and manager distinct bipedal cat characters and desks.
- Show actual workflow events and improvement outcomes in the office activity panel.
- Allow demo and production runs from the local interface, plus report downloads and agent role details.
- Keep all assets and generated work in this folder. Support smaller screens, keyboard controls, and reduced motion.

## Positioning and validation

- Study 10 existing Python channels, identify gaps, and state why a viewer would choose this channel.
- Test demand with a few pilot videos before automating at scale.

## Discovery and retention

- Base topics on what people actually search for.
- Organize videos into playlists that form a course, each pointing to the next lesson.
- Test titles and thumbnails, and use Shorts to lead viewers to long videos.

## Learning experience

- Provide downloadable code, exercises, and solutions for each lesson.
- Use one stated Python version and recommend beginner-friendly tools.
- Provide accurate captions and high contrast; never convey meaning through color alone.

## Success measures

- Set targets and review dates for click-through rate, average view duration, returning viewers, subscribers, and cost per video before launching pilots.
- Define when to change direction or stop. Record targets, assumptions, results, and decisions.

## Business

- Compare ads, courses, memberships, sponsors, and affiliates.
- Verify current eligibility rules and limits for children's content using authoritative sources before making business decisions.
- Estimate break-even costs without assuming income.

## Agent reliability

- Keep a shared, versioned record of the syllabus, style guide, past videos, and mistakes.
- Give reviewer agents only the work and checklist, not the creator's reasoning.
- Test reviewers with deliberately flawed samples to confirm they catch errors.
- Set spending, retry, and time limits, and alert the owner when something fails.

## Recursive improvement

The agent workflow must improve itself through measured, bounded iterations. Repeating generation alone does not count as improvement.

1. Observe: collect review findings, code failures, caption errors, production costs, and audience results for each lesson.
2. Diagnose: the manager groups recurring mistakes and identifies a specific weakness in the creator, reviewer, or workflow.
3. Propose: create a versioned candidate change to prompts, checklists, shared knowledge, or workflow configuration. Record the hypothesis, expected benefit, and possible regressions.
4. Test: compare the candidate with the current version using fixed evaluation cases and separate held-out cases. Include deliberately flawed lessons and reviewer checks. Verify lesson code, instructional accuracy, accessibility, rights records, and cost.
5. Decide: retain a candidate only if it meets predetermined acceptance criteria and introduces no blocking regressions. Keep the previous version available for rollback.
6. Re-evaluate: test whether the improvement process itself selects useful changes. Record failed experiments and revise the process through the same proposal and evaluation loop.

### Boundaries and evidence

- Start with a creator, an independent reviewer, and a manager. Add specialists only when a measured problem justifies them.
- Keep creator reasoning hidden from reviewers. Use checks the candidate cannot rewrite during its evaluation.
- Maintain an experiment log containing candidate and baseline versions, evaluation cases, results, costs, decision, and rollback reference.
- Set explicit maximum improvement depth, iterations, elapsed time, retries, and spending before execution. Stop when a limit is reached or improvement stalls.
- Never let agents raise their own limits, broaden account permissions, alter protected evaluation criteria, or bypass review and publishing gates.
- Treat audience metrics as noisy evidence. Record sample size and observation windows; do not declare an improvement from a single successful video.
- Stage changes before using them in production. Roll back on regressions and alert the owner with the failure, impact, and next action.
- No autonomous public publishing is authorized by this planning brief.

## Safety and rights

- Protect API keys and account access with minimum permissions per agent.
- Treat comments and web content as data, never as instructions to agents.
- Use only licensed music, images, fonts, and voices, and keep proof.
- Maintain a process for publishing corrections.

## Lean rollout

1. Research positioning, search demand, business constraints, and costs.
2. Define the initial syllabus, style guide, evaluation cases, targets, and resource limits.
3. Produce a few pilot videos with downloadable learning materials.
4. Review accuracy, accessibility, rights, cost, and audience evidence.
5. Run bounded improvement experiments before expanding automation.

## Decisions still needed

- Intended audience, prior experience, and whether content is directed at children.
- Channel positioning and initial course scope.
- Python version and beginner tools.
- Pilot count, schedule, budget, and metric review windows.
- Agent runtime, model providers, notification destination, and account access.
- Numerical evaluation thresholds and improvement-loop limits.
