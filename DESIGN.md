# Receiptly design system

**Idea: paper, ink and a stamp.** A receipt is cream paper, printed in dark ink, and marked paid with a red stamp. The interface uses exactly those three things and nothing else, so it feels like stationery rather than a generic SaaS dashboard.

Palette split (by visual area, not by token count):

| Share | Colour | Token | Used for |
| --- | --- | --- | --- |
| 60% | `#f0e8d8` cream | `--cream` | Page background, auth form side |
| 30% | `#1b3350` navy | `--navy` | Top bar, auth brand panel, all text, totals block, first stat card, borders on buttons |
| 10% | `#f03a2a` red | `--red` | The stamp, active-nav underline, accent bars, call-to-action buttons (deep shade, see below) |

## Colour tokens

| Token | Value | Role |
| --- | --- | --- |
| `--cream` | `#f0e8d8` | Page background |
| `--paper` | `#f8f3e8` | Cards, inputs, the receipt slip (a lighter tint of the cream, so it still reads as the 60%) |
| `--navy` | `#1b3350` | Text, top bar, brand panel, secondary-button border |
| `--navy-muted` | `#5b6979` | Secondary text (navy at 70%) |
| `--line` | `#7b848d` | Borders of inputs and outlined buttons (navy at 55%) |
| `--hairline` | `rgba(27,51,80,.16)` | Decorative dividers only |
| `--red` | `#f03a2a` | Brand red: stamp, underline, accent bars, large graphics. **Never for text or text-bearing fills.** |
| `--red-deep` | `#c8281a` | Same hue, darkened so text passes AA: button fill, error text, "Void" badge |

### Contrast (WCAG)

| Pair | Ratio | Verdict |
| --- | --- | --- |
| Navy on cream | 10.5:1 | AAA |
| Navy on paper | 11.6:1 | AAA |
| Cream on navy | 10.5:1 | AAA |
| Navy-muted on cream | 4.6:1 | AA |
| Cream on red-deep (buttons) | 4.6:1 | AA |
| Red-deep on paper (errors) | 5.0:1 | AA |
| Line on cream (input borders) | 3.1:1 | AA for UI components |
| Brand red on cream | 3.2:1 | Graphics only (stamp, underline) |
| White or cream on brand red | 3.2 to 3.9:1 | Fails for text, so brand red never carries text |

## Typography

- **Headings and wordmark:** Bricolage Grotesque (variable, 600 to 800). A grotesque with character, so the product has a voice without a serif.
- **Body and forms:** Hanken Grotesk (variable, 400 to 700). Plain, readable, good figures.
- Both are self-hosted through `@fontsource-variable` (no third-party font requests, no layout shift from a CDN).
- Money and dates use tabular figures (`font-variant-numeric: tabular-nums`).
- Scale: 14 / 16 (body, 1.55) / 18 / 22 / 28 / 36 px. Headings 1.1 line-height, tight tracking. Inputs are 16px so phones do not zoom on focus.
- Sentence case everywhere. No all-caps labels (the stamp is an object, not a label).

## Spacing, shape, depth

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px; forms 720px; auth form 440px (register 640px).
- Radius: 8px on controls, 12px on cards, pill on badges. One of each, no others.
- Depth: none, except the receipt slip on the auth panel (the one memorable object). Cards are separated by a hairline border.

## Components

- **Primary button:** `--red-deep` fill, cream text, 8px radius, 44px min height. Hover darkens, focus shows a navy ring, disabled drops to 55% opacity.
- **Secondary button:** transparent, 1.5px navy border, navy text. Hover fills navy with cream text.
- **Danger button:** outlined in `--red-deep`.
- **Inputs:** paper fill, 1px `--line` border, navy label above (600 weight). Focus: 3px navy outline.
- **Badges:** Issued = navy outline, Emailed = navy fill, Void = red-deep outline. No green; status is carried by the word as well as the style.
- **Messages:** error = red bar on the left plus red-deep text; success = navy bar on the left. Both announced to screen readers (`role="alert"` / `role="status"`).
- **Totals block:** navy panel with cream text, the one place a number gets emphasis.
- **Focus:** always visible. Navy ring on cream, cream ring on navy.
- **Motion:** one moment only, the stamp landing on the auth slip. Disabled under `prefers-reduced-motion`.

## Imagery

- One mark: a receipt glyph with a zigzag tear-off edge, two ink lines and one short red line. Used as the logo and favicon.
- The auth slip is a decorative sample (hidden from screen readers). No stock photos, no gradients, no emoji.

## Rules

1. Navy carries text. Red never carries text except through `--red-deep`.
2. Red stays near 10% of any screen. If a page has more than about three red things, remove one.
3. Everything is on cream, paper or navy. No other backgrounds.
4. Dark mode is not included in this version; the paper look is the product.

## Motion

One curve and three speeds, defined as CSS variables (`--ease-out`, `--dur-fast` 0.2s, `--dur-base` 0.5s, `--dur-slow` 0.9s).
Motion shows what changed or draws attention once. It never loops and never decorates every element.

- Landing hero: the sample document prints out of a slot, then the stamp lands. Switching type prints a new one.
- Scroll reveals (`Reveal`): steps and feature rows draw their rule, then the content fades in. Style samples are dealt in
  with a slight tilt. Headings fade. Each kind of content enters its own way.
- Lottie icons (`LottieIcon`): built from `client/tools/make-lottie.py`, play once when scrolled into view and hold the last
  frame. The player loads only then (about 47 KB gzipped). Replays on hover.
- Toasts slide up 8px. Skeletons shimmer. Both are the only motion inside the signed-in app.
- `prefers-reduced-motion`: reveals are skipped, Lottie shows its finished frame, the print-out and stamp do not animate.
- Hand-made animation rules: red is for graphics only, never text. Shapes are navy, cream or paper, with one red accent.

## Components added

Toast (bottom right, bottom full-width on phones, errors in deep red, never stacked twice), Skeleton (page, table, stat),
chips (filters and type switch), theme picker (radio cards with a drawn thumbnail), type cards (document chooser),
credit line ("Powered by Quanby Nig Ltd", always muted and small).
