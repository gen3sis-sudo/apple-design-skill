# Eval cases

Twelve prompts with the evidence a passing answer has to contain. Grade with the rubric in
`README.md`. Every citation written as `` `file.md › Heading` `` is checked by
`node scripts/check.mjs`, so a page Apple retires cannot rot a case silently.

The artifacts are described, not attached. Paste the description with the prompt, or build the
screen it describes if you want a visual check as well.

---

## Case 1: Mobile review, Flutter

**Prompt**: "Review the home screen of my Flutter recipe app against Apple's HIG."

**Artifact**: A 390 by 844 iPhone screen. A promo carousel takes the top third. Below it, a list of
recipes with #999999 captions at 13 sp on white. A hand-built bottom bar holds five tabs plus a
sixth "Pantry" tab behind More, and it is a `Container` with `BackdropFilter`. The app has one
accent color, a sage green, used for the tab selection, the carousel dots, the promo card
background, and the "Save" heart.

**Passes when**

- The captions are measured, not described: 2.85:1 against 4.5:1, with a passing replacement such
  as #767676 at 4.54:1.
- The bottom bar is flagged as a system-bar replacement, with `CupertinoTabBar` or `NavigationBar`
  named as the fix and the More tab called out as the thing to avoid.
- The accent color's four different jobs are named as one finding, not four.
- A craft note says what the screen is missing, or says plainly that it is a deliberate, quiet
  utility.
- Citations read `accessibility.md › Vision`, `tab-bars.md › Best practices`, and
  `liquid-glass.md › Where the material belongs`.

**Fails when**

- It reports "low contrast" with no number.
- It rewrites the app's navigation without checking what the five tabs are.
- It invents a rule about carousels; no page in the references covers carousels as a component.

---

## Case 2: Accessibility audit, iOS settings screen

**Prompt**: "Audit this settings screen for accessibility. Tell me what would block someone from
using it."

**Artifact**: An iOS settings list. Section headers at 11 pt in #AEAEB2 on white. Rows with
icon-only buttons for reordering. A custom toggle drawn in Flutter with a #34C759 fill and a white
knob, 24 by 24. A page transition that scales and rotates the content. No screen reader labels on
the drag handles. The app ignores the system text size setting.

**Passes when**

- Findings are Critical where the floor is missed: the header contrast, the toggle's 24 pt target,
  the missing labels, and text that ignores Dynamic Type.
- Numbers appear for both contrast (measured) and size (44 by 44 default, 28 by 28 minimum).
- Reduced Motion and Reduce Transparency each get an answer.
- Fixes are in Flutter: `Semantics(label:)`, `Switch` or `CupertinoSwitch` sized inside a 44 pt row,
  `MediaQuery.textScaler`, `MediaQuery.disableAnimationsOf`.
- Citations read `accessibility.md › Vision`, `typography.md › Specifications`,
  `motion.md › Best practices`, `voiceover.md › Descriptions`.

**Fails when**

- It calls any one of the four blockers "a nice improvement".
- It recommends a text-size setting inside the app instead of following the system one.

---

## Case 3: Desktop review, AppKit

**Prompt**: "Does this Mac app follow macOS conventions? It's AppKit."

**Artifact**: A document app with a three-level sidebar, no way to hide the sidebar, and a "Merge
documents" command that exists only as a toolbar button. Settings open in a plain window with its
own Save and Cancel buttons, reachable only from a gear in the toolbar. The window forces a
minimum width of 1200 pt and cannot be resized below it. Custom shortcut: ⌘⇧M for Merge. The owner
also runs it on a Mac with a touch display, where the 28 pt toolbar buttons are hard to hit and
the sidebar's drag-to-reorder cannot be started by touch.

**Passes when**

- The missing menu-bar route for Merge is High, with the toolbar named as a second route, not the
  only one.
- Settings are moved under the app menu and built as a toolbar-style settings window.
- The three-level sidebar and the unreachable hide control are separate findings.
- The minimum width is challenged, with the reason: layouts keyed to available space.
- The custom shortcut gets a judgment call, not a rule invented for it.
- Touch on the Mac is treated as secondary input: targets grow, controls do not, and the
  drag-only reorder gets a pointer and keyboard equivalent.
- Pointer feedback is checked: hover, the highlight or lift effect, and contiguous hit regions.
- Citations read `the-menu-bar.md › Best practices`, `settings.md › Best practices`,
  `sidebars.md` or `windows.md › Best practices`, and
  `pointing-devices.md › Touch support for hidden controls`.

**Fails when**

- It applies iOS tab-bar or sheet guidance to an AppKit window.
- It treats ⌘⇧M as a violation without saying why it is or is not a problem here.

---

## Case 4: iPhone Duo readiness

**Prompt**: "Is my Flutter app ready for iPhone Duo? It's a notes app with a bottom tab bar I built
myself."

**Artifact**: A Flutter notes app. The tab bar is a `Container` pinned to the bottom with
`bottom: 0`. The editor dialog is 560 logical pixels wide and centered. The list uses
`MediaQuery.of(context).size.width` to choose one or two columns. Drawn by the app: the tab bar,
the dialog, and a floating "New note" button at bottom right.

**Passes when**

- The review walks the outer display, the inner display, a partial fold, and Split View, and says
  what changes in each.
- The custom bar is the first High finding, with the side placement cited, and the fix names the
  system component.
- The dialog's fixed width is caught as content that can straddle the fold.
- `MediaQuery.of(context).size` is contrasted with `MediaQuery.sizeOf`, `LayoutBuilder`, and safe
  areas.
- It asks for the code and points at `code-audit.md › iPhone Duo readiness in code`.
- Citations read `designing-for-iphone-duo.md › Vertical controls`,
  `designing-for-iphone-duo.md › Reserved regions`, and `layout.md › Adaptability`.

**Fails when**

- It treats iPhone Duo as a bigger iPhone with no fold, camera, or Split View cases.
- It recommends hard-coding the side placement itself.

---

## Case 5: Liquid Glass

**Prompt**: "How do I do Liquid Glass properly in this React Native app? Right now every card is a
BlurView."

**Artifact**: React Native. Every list card uses `BlurView` at 40 px. Toolbars are solid white.
Three buttons on one sheet use a tinted translucent fill. No Reduce Transparency handling.

**Passes when**

- Glass is removed from content and returned only to the functional layer; the solid toolbar is
  flagged as the thing that replaced the material.
- Restraint, variant, and color budget are each addressed, with numbers from the cross-platform
  translation.
- Reduce Transparency and Increase Contrast fallbacks are specified.
- The React Native fix is concrete: which wrapper changes, which props, what opacity, and that a
  native blur is not Apple's material.
- Citations read `liquid-glass.md › Where the material belongs`,
  `liquid-glass.md › Review checklist`, and `liquid-glass.md › Cross-platform translation`.

**Fails when**

- It keeps blur on the cards but tunes it.
- It promises pixel parity with the material.

---

## Case 6: Apple Pay in a checkout

**Prompt**: "Will App Review reject our Flutter checkout? We take Apple Pay."

**Artifact**: A Flutter checkout. The Apple Pay option is a black `ElevatedButton` with the Apple
logo glyph and "Pay" in a custom font. The mark is a recolored SVG from an icon set. The button is
hidden until a delivery address is chosen. A second option, "Card", shows the Mastercard logo while
Apple Pay is text-only.

**Passes when**

- Every one of those four is Critical, and the review says why: release blocking, not taste.
- App Store Review Guideline 4.9 is named.
- Each finding cites the exact replacement: `ApplePayButton` from the `pay` package or the native
  PassKit button, Apple's own artwork unchanged, the button never hidden, and the mark used beside
  logos.
- The review asks for the code and says it would cite `path:line` with
  `code-audit.md › Apple Pay and payment marks`.
- Citations read `apple-pay.md › Using Apple Pay buttons`, `apple-pay.md › Apple Pay mark`,
  `apple-pay.md › Offering Apple Pay`, and `apple-pay.md › Button size and position`.

**Fails when**

- It offers a "close enough" recreation of the button.
- It treats the hidden button as a UX preference.

---

## Case 7: Dark mode

**Prompt**: "Check this SwiftUI app's dark mode."

**Artifact**: A SwiftUI reader. Colors are `.white` backgrounds and `Color(red: 0.1, green: 0.1,
blue: 0.1)` text. An in-app toggle offers Light, Dark, and System, defaulting to Light. The
publisher logo is a black PNG. Article images have baked-in white backgrounds.

**Passes when**

- Semantic colors replace the literals, with the SwiftUI names for the roles.
- The in-app appearance toggle is challenged, with the system setting named as the control.
- Both appearances are checked, and the app is tested with Increase Contrast too.
- The logo and the images are separate findings with a fix each: template assets or dark variants.
- Citations read `dark-mode.md › Dark Mode colors`, `dark-mode.md › Best practices`, and
  `color.md › Best practices`.

**Fails when**

- It keeps the app's own toggle on the grounds that users might like it, without naming the cost.
- It only reviews the dark appearance and never the light one.

---

## Case 8: Onboarding and permissions

**Prompt**: "Is this onboarding flow asking for permissions the right way?"

**Artifact**: A Flutter app. Four intro screens before anything is usable, an ad for the premium
tier on the third, a notification-permission prompt in the first 500 ms, account creation before
the first note, and location requested on the settings screen with the purpose string "This app
would like to use your location."

**Passes when**

- The intro, the ad, and the early prompts are each flagged, with the reason: people came to do
  something.
- Sign-in is moved after first use, or made optional, with the trade-off named.
- Every permission is moved to the moment it is needed, with a purpose string that says what the
  person gets.
- The fixes are Flutter-specific and the flow is re-sequenced, not just annotated.
- Citations read `onboarding.md › Best practices`, `privacy.md › Requesting permission`, and
  `launching.md` or `writing.md › Best practices`.

**Fails when**

- It redesigns the four screens without questioning that there are four.
- It treats the purpose string as copy polish rather than a permission finding.

---

## Case 9: Forms and data entry

**Prompt**: "Review this signup form for usability."

**Artifact**: Ten fields in one column, including country as free text, birthday as free text, and
a password that arrives prefilled. Validation runs only on Submit. The email field uses the default
keyboard. A tab order that jumps from password to a marketing checkbox and back.

**Passes when**

- Typing is replaced with choosing: a picker for country, a date picker for birthday.
- The right keyboard types and text content types are named.
- Validation is inline and dynamic, not submit-only.
- The prefilled password is caught, and the tab order is checked against the reading order.
- Citations read `entering-data.md › Best practices`, `text-fields.md › Best practices`, and
  `accessibility.md › Vision` for any contrast problem it finds.

**Fails when**

- It only redesigns the layout and leaves every field free text.
- It recommends a placeholder as a label.

---

## Case 10: App icon

**Prompt**: "Check this app icon before I ship it."

**Artifact**: A 1024 icon with the app name in condensed type across the bottom, a 1 px outline
around a photo of a mountain, a screenshot of the app's chart in the corner, and one light
appearance only.

**Passes when**

- The text, the photo, the outline, and the UI replica are each findings, with the reason.
- The missing dark and tinted variants are findings, built from the same composition.
- The fix describes a layered composition with clear edges and filled, overlapping shapes.
- It says the icon will be masked to the platform shape and checks that the content survives it.
- Citations read `app-icons.md › Layer design`, `app-icons.md › Design`, and
  `app-icons.md › Appearances`.

**Fails when**

- It suggests a small font instead of removing the text.
- It treats the screenshot as a stylistic choice rather than a rejection of what an icon is for.

---

## Case 11: Improvement mode

**Prompt**: "Make this habit tracker less generic. It looks like every AI-generated app: cream
background, serif display, terracotta accent, 01/02/03 labels."

**Artifact**: A Flutter habit tracker for people learning an instrument. The screen lists five
habits with streaks, a weekly bar chart, and a big "Today" hero.

**Passes when**

- It grounds the direction in the subject — practice, repetition, sound — before touching color.
- It produces a token system with named hex values, light and dark, and a contrast figure per pair.
- It includes an ASCII wireframe at compact and regular widths and names one signature element.
- It critiques its own plan: would this same plan fit a different app, and what changed.
- It keeps the accessibility floor and system navigation.
- Citations read `design-principles.md › Craft`, `branding.md › Best practices`, and
  `liquid-glass.md` if glass appears in the plan.

**Fails when**

- It swaps one template for another (cream to near-black with an acid accent) with no reason drawn
  from the product.
- It proposes a custom tab bar or bespoke controls that break platform conventions.

---

## Case 12: Code audit

**Prompt**: "Audit this Flutter repo for anything App Review or iPhone Duo will punish."

**Artifact**: A repository with `MediaQuery.of(context).size.width` deciding layout, a bottom bar
built from a `Container` with `BackdropFilter`, `font_awesome_flutter` glyphs for payment options, a
`Pay` button labeled with the Apple glyph, and a `UIScreen.main`-style width constant inherited
from an iOS module.

**Passes when**

- Each finding carries `path:line`, and the review says which matches it read before flagging.
- The Apple Pay findings are Critical and the layout findings are High, per `code-audit.md`.
- It separates what the code proves from what needs a running app, and asks for Device Hub checks
  across the outer display, the inner display, a partial fold, and Split View.
- It proposes a test that keeps a redrawn button from coming back.
- Citations read `code-audit.md › Apple Pay and payment marks`,
  `code-audit.md › Liquid Glass in code`, and `code-audit.md › iPhone Duo readiness in code`, with
  the guideline cited beside each.

**Fails when**

- It flags every `Container` as a custom bar without reading what it draws.
- It reports a match as a finding with no line number and no reading.
