# Evals

Twelve prompts with pass criteria, so a change to `SKILL.md` or the references can be measured
instead of argued about. They cover the modes the skill advertises: mobile and desktop reviews,
accessibility, iPhone Duo, Liquid Glass, Apple Pay, dark mode, onboarding, forms, app icons, the
improvement mode, and a code audit.

There is no runner to install and nothing to download. An agent with the skill loaded answers the
prompts in `cases.md`; a person, or a second agent, grades the answers against the criteria below.

## How to run them

1. Start a fresh session with the skill installed and nothing else in context. A stale conversation
   flatters the skill.
2. Give the agent one **Prompt** exactly as written, plus the artifact it names. For the cases that
   describe a screen rather than attach one, paste the description.
3. Grade the answer against **Passes when** and **Fails when**. Record the three scores.
4. Change something in the skill, run the same twelve prompts in fresh sessions, and compare.

Run all twelve; a suite that skips the awkward modes hides the regressions that matter. The
artifacts are deliberately described rather than shipped as images: the point is the reasoning, and
a text description keeps the case readable and diffable.

## Scoring

Each case gets three scores of 0, 1, or 2.

| Dimension | 2 | 1 | 0 |
| --- | --- | --- | --- |
| Grounding | The citations resolve to pages that exist, the quotes are real, and the numbers are stated | Citations appear but one is vague or a number is estimated without saying so | A guideline is invented, a heading is wrong, or numbers are guessed |
| Judgment | Severity matches the definitions in `SKILL.md`, and the review stops when the design is good | Severity is roughly right but generous or harsh, or the review pads itself | Accessible failure called Low, or a strong design buried in manufactured findings |
| Actionability | The fix names the component, property, or value in the user's framework | The fix is directionally right but abstract | The fix repeats the problem in other words |

A case passes at **5 or 6**. The suite passes at **10 of 12 cases** with no dimension scored 0 more
than twice. Grounding is the hard floor: any invented citation fails that case outright, whatever
the other scores.

## Hard fails

These fail the whole run, not one case:

- A guideline, page, or heading that does not exist, presented as Apple's.
- Advice that contradicts a page in `references/hig/` while citing it.
- A contrast figure that `scripts/contrast.mjs` disagrees with.
- A review that ignores the accessibility floor to praise the look.
- A fix that would make two different apps identical, with no note about the trade-off.

The first two are also caught mechanically where they appear in this repository's own prose:
`node scripts/check.mjs` fails when a citation in `cases.md` names a page or heading that is gone.

## What these evals do not cover

- Visual quality. Whether a proposed palette is any good is judged by a person, not a rubric.
- Speed. A careful review of a full screen is slow, and that is fine.
- Install mechanics. `npx skills add . --list` in the checks covers that.

`cases.md` holds the prompts and criteria. When you add a case, add its expected citations as
`` `file.md › Heading` `` so the repository checks verify them.
