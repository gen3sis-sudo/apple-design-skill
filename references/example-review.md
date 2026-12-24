# A worked example review

> Hand-written companion to `SKILL.md`. Load it when you want the shape of a finished review: one
> finding written badly and well, a full report at the length a real screen deserves, and the
> reasoning behind each call. Copy the structure, never the findings.

The artifact is a Flutter app, so this review speaks Flutter and loads
`references/cross-platform.md` beside the guideline pages. The numbers come from
`scripts/contrast.mjs`, the quotes from the pages named beside them, and the fixes are written in
the framework the app already uses.

## The artifact

**Ridgeline**, a hiking companion for iPhone. Reviewed from a 390 by 844 screenshot of the home
screen and the app's `theme.dart`. Dark mode, iPad, and iPhone Duo were not shown, so the review
says so once and moves on. The screen shows a gradient hero card ("12.4 km this week"), three
recent hikes, a Saved state behind a More tab, and a hand-built bottom bar: a `Container` with a
`BackdropFilter`, six destinations, and a floating record button.

## The same finding, badly and well

Bad: *"The subtitle text is too light and hard to read. Consider improving the contrast."*

Good:

> **What**: Trail subtitles render #999999 on #FFFFFF at 13 sp. Measured, that is 2.85:1; the
> floor is 4.5:1.
> **Why**: `accessibility.md › Vision`: "Up to 17 pts | All | 4.5:1".
> **Fix**: #767676 keeps the gray and measures 4.54:1. In `theme.dart`, use
> `colorScheme.onSurfaceVariant` so the pair adapts in dark mode.

The difference is not the length. It is that the second one can be checked, changed, and tested.

## The report

### Summary

Ridgeline's home screen gets the hard parts right: system type, one accent hue, and tap targets
above the floor. It is held back by a secondary color that fails contrast at 2.85:1, a hand-built
bottom bar that will not follow iPhone Duo or Liquid Glass, and a hero that could belong to any
fitness app. Overall rating: **Critical issues**.

Verified from a 390 by 844 screenshot and `theme.dart`. Not shown: dark mode, tablet, iPhone Duo
poses, and the code behind the bar, so anything that depends on them is a limit, not a finding.

### Critical

**Low-contrast secondary text.**
**What**: Trail subtitles are #999999 on #FFFFFF at 13 sp, 2.85:1.
**Why**: `accessibility.md › Vision`: "Up to 17 pts | All | 4.5:1".
**Fix**: #767676 (4.54:1) for the same look, or `colorScheme.onSurfaceVariant` in `theme.dart`
so the pair adapts to dark mode. Both measured with `node scripts/contrast.mjs`.

### Improvements

**High — six destinations.**
**What**: Five tabs plus "Saved" folded into a More tab.
**Why**: `tab-bars.md › Best practices`: "The More tab makes it harder for people to reach and
notice content on tabs that are hidden, so limit scenarios in your app where this can happen."
**Fix**: Four tabs — Explore, Hikes, Map, You — with Saved as a segmented control inside You.
Nothing moves behind More.

**High — the bottom bar is hand-built.**
**What**: A `Container` with a `BackdropFilter` and a `Row` of icons imitates the system bar.
**Why**: `liquid-glass.md › Where the material belongs`: "Standard system components pick up the
material automatically." `designing-for-iphone-duo.md › Vertical controls`: "On iPhone Duo,
toolbars, tab bars, and navigation controls that are typically at the top and bottom of the
display move to the side, preserving vertical space for content and keeping controls within easy
reach."
**Fix**: `CupertinoTabScaffold` with `CupertinoTabBar` for the iOS look, or `NavigationBar` if the
app wants Material. Delete the blur and the `Row`; the system supplies the material, the scroll
edge effect, and the side placement. Style it through `CupertinoTabBar`'s own properties, never by
painting a solid color beneath it.

**High — the record button ignores the safe area.**
**What**: `Positioned(bottom: 16)` inside a `Stack`, with the list padded by a hardcoded 88. On an
iPhone Duo outer display the controls sit on the side, and the home indicator can cover the
button.
**Why**: `layout.md › Guides and safe areas`: "Respecting the safe area is essential to make sure
system UI and hardware features like the Dynamic Island don’t obstruct content and controls."
**Fix**: `SafeArea` around the tab scaffold, `MediaQuery.paddingOf(context).bottom` for the
button's offset, and `LayoutBuilder` rather than `MediaQuery.of(context).size` for layout
decisions. Test at 320, 390, and 744 wide with `textScaler` at 2.0.

**Medium — hard-coded light colors.**
**What**: `Colors.white`, `Color(0xFF1C1C1E)`, and `Color(0xFFF2ECE4)` in `theme.dart`.
**Why**: `dark-mode.md › Dark Mode colors`: "Avoid using hard-coded color values or colors that
don’t adapt."
**Fix**: `ColorScheme.fromSeed(seedColor: ridgeTerracotta)` and `ThemeMode.system`. Keep the trail
palette in a `ThemeExtension` with a light and a dark value per role, so nothing in the widget tree
names a raw color.

**Medium — mixed capitalization.**
**What**: "Start hike", "TRAIL CONDITIONS", and "Saved Hikes" on one screen.
**Why**: `writing.md › Best practices`: "Adopt capitalization rules that align with your app’s
style, then apply them consistently."
**Fix**: Sentence case for buttons, eyebrows, and labels ("Trail conditions"); title case only for
screen titles. All-caps eyebrows go away with the 01/02/03 markers below.

**Medium — a haptic on every scroll tick.**
**What**: `HapticFeedback.selectionClick()` fires from the scroll listener every few rows.
**Why**: `playing-haptics.md › Best practices`: "Avoid overusing haptics." The same page:
"Sometimes a haptic can feel just right when it happens occasionally, but become tiresome when it
plays frequently."
**Fix**: Keep haptics for discrete outcomes — recording started, hike saved, milestone reached —
and add a settings toggle. Remove the scroll listener.

**Low — the empty state stops at the news.**
**What**: "No hikes yet." with no action.
**Why**: `writing.md › Best practices`: "An empty screen can be daunting if it isn’t obvious what
to do next, so guide people on actions they can take, and give them a button or link to do so if
possible."
**Fix**: A "Record your first hike" primary button and an "Import a GPX file" secondary link.

### Craft notes

**High — the screen has no point of view.** A gradient hero with one big number, 01/02/03 markers
on three hikes, and a terracotta accent are three of the looks generated interfaces arrive with.
None of them comes from hiking. The number is also not the thing a hiker cares about: the shape of
the climb is.

**Medium — make the elevation profile the signature.** Keep the token set and drop the gradient.
The hero becomes the week's distance above a one-pixel elevation polyline drawn from the recorded
routes; the same polyline becomes the section divider and the empty-state illustration; the
terracotta moves to the primary action and the "you are here" marker, and nothing else. Type stays
system throughout, with `FontFeature.tabularFigures()` on every distance and duration so the
numbers stop jittering as they update.

**Low — remove one accessory.** The 01/02/03 markers say nothing true about the hikes. Drop them
and let spacing group the list.

### What works

- Running text is `textTheme.bodyLarge` at 17 pt, and it is the only size used for prose.
- The record button is 56 by 56, comfortably above the 44 by 44 floor.
- One accent hue, reserved for the primary action.
- Icons come from `CupertinoIcons` alone, so the weights match.
- First load shows a skeleton list instead of a spinner, and it keeps the page structure.

### Platform notes

- **Flutter**: Cupertino widgets for the iOS surfaces, `CupertinoPageTransitionsBuilder` to keep
  the back swipe, `MediaQuery.textScaler` for the scaling test, and `SystemUiOverlayStyle` for the
  status bar. The Material `NavigationBar` is a fine alternative if the app is deliberately
  cross-platform; mixing the two on one screen is not.
- **iPhone Duo**: standard bars move to the side on their own. The hand-built bar is the only part
  of this screen that will not, which is why it is the second High finding rather than a note.
- **Next step**: the screenshot cannot show repeats of #999999 or where the bar paints its fill.
  Ask for the repository and run the tables in `references/code-audit.md`.

## Why the review is shaped this way

- **Severity follows the numbers.** The contrast failure is Critical because it is a measured
  accessibility floor; the empty state is Low because it costs a person one extra tap.
- **Every citation was opened.** The quotes above come from the pages named, and each was read
  before it was used. No page is cited twice for the same point, and nothing is attributed to
  Apple that the page does not say.
- **Fixes are in Flutter**, naming the component, the property, or the value: `CupertinoTabBar`,
  `MediaQuery.paddingOf`, #767676.
- **Craft is judged with a proposal, not a complaint.** "No point of view" is followed by the one
  the app could own, built from its own subject.
- **Limits are stated once.** Dark mode, iPad, and Duo were not shown, so the review says what it
  could not verify instead of turning the gap into a finding.
- **The rating follows the tags, not the mood.** One Critical finding makes the rating "Critical
  issues" even though most of the screen is strong; that is what the rule in `SKILL.md` is for.
- **It stops.** Eleven findings and a direction. A screen this size does not need twenty.
