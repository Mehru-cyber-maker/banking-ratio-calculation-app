# Workflow — what happens, in order

Running example: you leave **100** and **3**, then click **Calculate**.

---

## Phase 0 — page loads (once)

1. Browser opens `index.html`.
2. It loads `styles.css` (looks) and `app.js` (behavior).
3. `app.js` runs top to bottom:
   - defines `gcd` and `class Rational`
   - finds every HTML box by id (`els.dividend`, `els.quotient`, …)
   - attaches click/input listeners
   - calls `compute()` once so the default `100 ÷ 3` is already solved

Nothing is calculated until `compute()` runs.

---

## Phase 1 — you click Calculate

```
<form id="form">  submit
        │
        ▼
listener: e.preventDefault()   ← page does not reload
        │
        ▼
compute()
```

`compute()` is the only function that drives a full calculation.

---

## Phase 2 — read settings

| Step | Code | Example |
|---|---|---|
| 2.1 | Read slider | `places = 12` |
| 2.2 | Read checkbox | `trim = true` |
| 2.3 | Check `mode` | `"divide"` or `"free"` |

---

## Phase 3 — turn typed text into fractions

**Divide mode** (your main case):

| Step | What | Result |
|---|---|---|
| 3.1 | Read `"100"` | `fromDecimalString` |
| 3.2 | `"100"` has no point | `n = 100`, `d = 1` → **a = 100/1** |
| 3.3 | Read `"3"` | **b = 3/1** |

How `fromDecimalString` finishes one number:

```
trim spaces, drop commas
if it looks like 33.(3)  → special repeating parser
else split on "."
  "100"     → digits 100, denominator 10^0 = 1
  "12.50"   → digits 1250, denominator 10^2 = 100
constructor reduces with gcd
```

If the box is empty or not a number → `throw` → Phase 9 (error).

**Free mode** instead runs `parseExpr("12 + 7 × 2")`:
split into tokens → apply `× ÷` before `+ −` → same `Rational` ops.

---

## Phase 4 — divide (the real answer is born)

```
q = a.div(b)
```

Inside `div`:

```
q.n = a.n × b.d     = 100 × 1 = 100
q.d = a.d × b.n     = 1 × 3   = 3
constructor reduces → gcd(100,3) = 1
q = 100/3
```

`exprLabel` becomes `"100 ÷ 3"`.  
`restoreTarget` is **a** (`100/1`) — what we must get back later.

**This is the official result.** It is not `33.333`. It is the fraction `100/3`.

---

## Phase 5 — multiply back (prove it)

```
restored = q.mul(b)
         = (100/3) × (3/1)
         = 300 / 3
         → gcd 3 → 100/1
```

```
exactMatch = restored.equals(restoreTarget)
           = (100/1 === 100/1) → true
```

If this is `true`, the product rule is satisfied.

---

## Phase 6 — turn the fraction into something you can read

The fraction stays `100/3`. Display is extra work.

### 6a. Long division — `expand()`

```
100 ÷ 3
  integer part = 33
  remainder    = 1

bring down 0 → 10 ÷ 3 = 3  remainder 1
remainder 1 already seen → cycle starts
```

Result:

```
int        = "33"
nonRepeat  = ""
repeat     = "3"
terminating = false
```

So the number is **33.** and then **3 forever**.

### 6b. Formats

| Method | Output |
|---|---|
| `toRepeatingHTML()` | `33.` + overlined `3` |
| `toRepeatingPlain()` | `33.(3)` |
| `toFractionString()` | `100/3` |
| `toDecimalString(12)` | `33.333333333333` (rounded view only) |

### 6c. Cut + leftover (solution cards)

```
cut      = first 12 digits of q, no rounding   →  33.333333333333
cut×b    = that × 3                            →  99.999999999999
leftover = 100 − (cut×b)                       →  a tiny leftover fraction
sum      = cut×b + leftover                    →  100
```

That is how infinite digits are “solved”: **do not throw leftover away**.

---

## Phase 7 — paint the page

Each line writes into one HTML slot:

| Slot | What you see |
|---|---|
| `#quotient` | 33.3̅ |
| `#repeatMeta` | “block 3 repeats infinitely” |
| `#fraction` | 100/3 |
| `#kind` | Repeats forever · period 1 |
| `#restored` | 100 |
| `#matchBadge` | Restored exactly |

Then the comparison column:

```
Native JS:  Number("100") / Number("3")  →  33.333333333333336
            × 3                          →  100.00000000000001   (or similar drift)

Exact:      33.(3)  then × 3             →  100
```

Native math is **only** for that red column. It is not the real answer.

---

## Phase 8 — history

A new table row is prepended:

`100 ÷ 3 | 33.333… | 100 | native restore | Yes`

Older rows stay below.

---

## Phase 9 — if anything failed

`catch`:

- `#quotient` = `Error`
- `#restored` = message (`Division by zero`, `Invalid number`, …)
- badge = `Failed`

No history row.

---

## Other buttons (not the main path)

| You do | What finishes |
|---|---|
| Mode: Free calculator | hide two boxes, show expression box, set `mode` |
| Display decimals slider | only updates the number next to the slider (recalc on next Calculate) |
| Swap | exchange 100 and 3 |
| Clear | empty inputs, reset result text |
| Clear history | empty the table |

---

## One-line map of the whole trip

```
type 100 and 3
  → submit
  → text "100","3"
  → fractions 100/1 and 3/1
  → divide → 100/3
  → multiply → 100/1
  → expand 100/3 → 33.(3)
  → leftover = original − cut×3
  → write all of that into HTML
  → add history row
DONE
```

The decimal you see is a **printout**.  
The fraction `100/3` is what the app actually carries from step 4 to step 5.
