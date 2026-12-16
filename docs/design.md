# Design notes

Short notes on choices that are easy to undo by accident.

## Colours

Category colours come from a palette that was checked with a colour-vision simulator for
protanopia, deuteranopia and tritanopia. Neighbouring colours in the list stay apart for all
three, and each colour has a separate step for dark mode instead of an automatic inversion.

| Category            | Light     | Dark      |
| ------------------- | --------- | --------- |
| Food                | `#257de0` | `#338ced` |
| Transport           | `#f47230` | `#e76624` |
| Bills               | `#00b894` | `#00a888` |
| Education           | `#f2a600` | `#d28e05` |
| Health              | `#ee7fac` | `#e24d8b` |
| Family              | `#008a17` | `#0aac23` |
| Entertainment       | `#6a4ce2` | `#9887ef` |
| (next new category) | `#ec4647` | `#eb6263` |
| Other               | `#8a8f98` | same      |

"Other" is grey on purpose, so it reads as the leftover. New categories take the next unused
colour from this list. A colour someone picks for themselves is kept as it is in both themes.

Some of these colours are too light to read as text on white, so colour is never the only
label: every bar has the category name and amount next to it, and text is always in the normal
text colour, never in the series colour.

Budget states use their own colours (green, amber, red) and always come with words such as
"Over budget", so they never depend on colour alone.

## Charts

- **Where the money went** is a ranked list of bars, not a donut: lengths are easier to
  compare than angles, and long Sinhala names fit. Six categories are shown, and the rest are
  folded into "Others".
- **Spending through the month** is a running total, with the monthly budget as a dashed line,
  so you can see whether you are on course. Hover or tap shows the date and the total, and a
  hidden table gives screen readers the same numbers.
- **Last 6 months** has one bar per month; the selected month is dark and the others light.
- Every chart has one axis. Money is never plotted against a second scale.

## Money

Amounts are integers in the currency's smallest unit (cents, or whole yen). The amount box
accepts `1,250.50`, `1 250`, `Rs. 1,250` and `රු.1250`. Bank files also accept `-1,250.50`,
`(1,250.50)`, `1,250.50-`, `CR` and `DR`, and a decimal comma such as `1.250,50` when you tick
that option. Formatting uses the browser's `Intl.NumberFormat`, so each language gets its own
digit grouping and currency symbol.

## Sinhala text

The Sinhala interface puts a zero-width joiner (U+200D) after the virama in `්‍ර` and `්‍ය`,
the standard spelling, so these letters join correctly in every font. The tests check this.
Short month names on chart axes are cut by grapheme, so a letter is never split in half.
