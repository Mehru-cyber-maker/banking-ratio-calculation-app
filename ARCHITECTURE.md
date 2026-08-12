# ReversibleCalc — architecture

A small, layered calculator. **UI never does math. Math never touches the DOM.**

```
precision-calc/
├── index.html      # structure only (inputs, result slots, solution cards)
├── styles.css      # presentation only
├── app.js          # engine + wiring
└── ARCHITECTURE.md # this file
```

---

## 1. Layers

```
┌─────────────────────────────────────────────┐
│  Presentation                               │
│  index.html + styles.css                    │
│  forms, labels, result slots, history table │
└──────────────────┬──────────────────────────┘
                   │ DOM events / innerHTML
┌──────────────────▼──────────────────────────┐
│  Application (controller)                   │
│  compute(), parseExpr(), event listeners    │
│  reads inputs → calls engine → fills UI     │
└──────────────────┬──────────────────────────┘
                   │ Rational only
┌──────────────────▼──────────────────────────┐
│  Domain engine (pure)                       │
│  class Rational                             │
│  gcd, + − × ÷, expand, format, truncate     │
└─────────────────────────────────────────────┘
```

| Layer | May depend on | Must not do |
|---|---|---|
| Presentation | nothing | arithmetic |
| Application | Rational + DOM | invent new math rules |
| Domain | BigInt only | `document`, `Number` floats |

That is why reverse multiply always works: the engine never uses IEEE-754 for the real answer.

---

## 2. Core idea

**Store every value as a reduced fraction `n / d` (BigInt).**

```
100 ÷ 3  →  Rational(100, 3)
× 3      →  Rational(300, 3) → reduce → Rational(100, 1)
```

The decimal you see is **only a view**. The fraction is the source of truth.

```
                    ┌──────────────┐
   "100" , "3"  →   │  Rational    │  →  n=100, d=3
                    │  from string │
                    └──────┬───────┘
                           │  .div / .mul
                    ┌──────▼───────┐
                    │  Rational    │  n=100, d=1
                    │  result      │
                    └──────┬───────┘
           ┌───────────────┼────────────────┐
           ▼               ▼                ▼
     fraction 100/1   repeating 33.(3)   truncate 33.333
```

---

## 3. Domain engine (`Rational`)

| Method | Role |
|---|---|
| `constructor(n, d)` | reduce with `gcd`, keep `d > 0` |
| `fromDecimalString` | parse `100`, `33.3`, or repeating `33.(3)` |
| `add / sub / mul / div` | exact fraction arithmetic |
| `equals` | compare reduced pairs |
| `expand` | long division → terminating **or** repeating cycle |
| `toRepeatingHTML / Plain` | `33.3̅` and `33.(3)` |
| `toFractionString` | `100/3` |
| `toDecimalString` | rounded display only |
| `truncate(places)` | cut digits **without** rounding (for leftover demo) |

**Invariant:** for any `a`, `b ≠ 0`:

```
a.div(b).mul(b).equals(a)  ===  true
```

---

## 4. Application flow

```
User clicks Calculate
        │
        ▼
   compute()
        │
        ├─ mode === divide  →  a, b from two inputs
        │                     q = a.div(b)
        │                     restoreTarget = a
        │
        └─ mode === free    →  parseExpr()  (shunting-yard)
                              if a ÷ b found, same restore demo
        │
        ▼
   restored = q.mul(b)
   leftover = restoreTarget − truncate(q) × b
        │
        ▼
   Paint:
     quotient (repeating) · fraction · kind
     restored · match badge
     native JS column (Number) vs exact column
     solution cards (cut, incomplete product, leftover, sum)
     history row
```

**Restore identity (the product rule):**

```
truncate(q, k) × b  +  leftover  =  original
```

Leftover is still a `Rational`, so it is finite even when the decimal is infinite.

---

## 5. Presentation map

```
index.html
  header          brand
  hero            one-sentence problem
  workspace
    calc-panel    inputs + modes + results
    solution-panel  leftover walkthrough
    compare-panel   native float vs exact
  history         session table
```

IDs are the only contract between HTML and JS (`#dividend`, `#quotient`, `#solutionLive`, …).

---

## 6. Why infinite decimals do not break it

Two finite decimals always produce a **rational**.

| Case | Example | Storage |
|---|---|---|
| Terminates | `100 ÷ 4 = 25` | `25/1` |
| Repeats | `100 ÷ 3 = 33.(3)` | `100/3` |
| Long cycle | `1 ÷ 7 = 0.(142857)` | `1/7` |

`expand()` watches remainders in long division. A repeated remainder **is** the start of the cycle. There is no “infinite unique digits” path for `a ÷ b` with finite `a`, `b`.

---

## 7. What stays out of this build

- No backend, no npm, no framework
- No `Number` for the official result (only the “Native JavaScript” comparison column)
- No rounding inside `mul` / `div`

To grow later, split `app.js` without changing the contract:

```
js/
  rational.js     # domain
  parser.js       # parseExpr
  ui.js           # compute + DOM
```

The `Rational` class does not need to change.
