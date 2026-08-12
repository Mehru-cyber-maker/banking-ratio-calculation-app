# `app.js` — workflow by each piece of code

The file is read **top to bottom** when the page loads.  
Functions are only **defined** first. They **run later** when `compute()` or a button calls them.

---

## Block 1 — `gcd(a, b)`

```js
function gcd(a, b) { ... }
```

**When it runs:** every time a new `Rational` is created.

**What it does:** Euclidean algorithm on `BigInt`. Finds the greatest common divisor so `300/3` becomes `100/1`.

**Example:** `gcd(300n, 3n)` → `3n`.

---

## Block 2 — `class Rational` constructor

```js
constructor(num, den = 1n) {
  if (den === 0n) throw ...
  if (den < 0n) { flip signs }
  const g = gcd(num, den);
  this.n = num / g;
  this.d = den / g;
}
```

**When:** `new Rational(...)` or any `add/sub/mul/div`.

**Steps completed:**
1. Reject divide by zero.
2. Keep denominator positive.
3. Reduce.
4. Store `this.n` and `this.d`.

**Example:** `new Rational(300n, 3n)` → `{ n: 100n, d: 1n }`.

---

## Block 3 — `Rational.fromDecimalString(s)`

```js
static fromDecimalString(s) { ... }
```

**When:** `compute()` reads the input boxes.

**Steps completed:**
1. Trim, remove commas.
2. Remember `+` / `-`.
3. If text matches `33.(3)` → build head + repeating part (`cycle / 999…`).
4. Else must look like `100` or `12.5`.
5. `"12.5"` → digits `125`, den `10` → `125/10` → constructor reduces to `25/2`.
6. `"100"` → `100/1`.

**Output:** one `Rational`. This is how typing becomes math.

---

## Block 4 — the four operations

```js
mul(other)  →  (n1*n2) / (d1*d2)
div(other)  →  (n1*d2) / (d1*n2)   // also rejects 0
add(other)  →  common denominator
sub(other)  →  common denominator
equals      →  n and d both same
```

**When:** `compute()` does `a.div(b)` then `q.mul(b)`.

**Example 100 ÷ 3:**
```
div:  (100/1) ÷ (3/1) = 100/3
mul:  (100/3) × (3/1) = 300/3 → 100/1
equals: 100/1 === 100/1 → true
```

This block is the **main calculation**.

---

## Block 5 — `expand()`

```js
expand() { long division, watch remainders }
```

**When:** we need to *show* the number.

**Steps completed:**
1. Integer part: `100 / 3 = 33`.
2. Remainder `1`.
3. Loop: remainder × 10, next digit, new remainder.
4. If remainder is `0` → terminating.
5. If remainder seen before → that is the repeating cycle.

**Example:** remainders `1, 1, 1…` → repeat `"3"`.

**Returns:** `{ int, nonRepeat, repeat, terminating }`.

---

## Block 6 — display helpers

| Code | When | Completes |
|---|---|---|
| `toRepeatingHTML()` | paint quotient | `33.` + overlined `3` |
| `toRepeatingPlain()` | restore / history | `33.(3)` |
| `toFractionString()` | fraction box | `100/3` |
| `truncate(places)` | leftover demo | first N digits, no rounding |
| `toDecimalString(places)` | history / native helper | rounded decimal string |

`trimZeros(s)` is used by `toDecimalString` to drop `25.500` → `25.5`.

---

## Block 7 — connect to HTML

```js
const $ = (id) => document.getElementById(id);
const els = { form, dividend, divisor, ... };
let mode = "divide";
```

**When:** immediately on page load.

**Completes:** every input/output box is stored in `els` so later code can read/write them.  
`mode` starts as divide (two boxes: 100 and 3).

---

## Block 8 — small listeners (not the main calc)

| Code | You do | What finishes |
|---|---|---|
| `.mode` click | switch tabs | set `mode`, show/hide fields |
| `#places` input | move slider | update `12` label only |
| `#swap` click | swap | exchange the two inputs |
| `#clear` click | clear | empty boxes, reset result text |
| `#clearHist` click | clear history | empty table |

These do **not** call `div` / `mul`.

---

## Block 9 — `parseExpr(str)`

```js
function parseExpr(str) { ... }
```

**When:** Free calculator mode only.

**Steps completed:**
1. Turn `× ÷` into `* /`.
2. Split into tokens: numbers and operators.
3. Shunting-yard: `× ÷` before `+ −`.
4. Each number → `fromDecimalString`.
5. Each op → `add/sub/mul/div`.
6. Return one `Rational`.

---

## Block 10 — `compute()` — the main workflow

This is the heart. It runs on **Calculate** and once at startup.

### 10.1 Read settings
```js
const places = Number(els.places.value);
const trim = els.trimZeros.checked;
```

### 10.2 Build `a`, `b`, `q` (inside `try`)

**If `mode === "divide"`:**
```js
a = fromDecimalString(dividend)   // "100" → 100/1
b = fromDecimalString(divisor)    // "3"   → 3/1
q = a.div(b)                      // 100/3     ★ MAIN DIVIDE
restoreTarget = a                 // must get 100 back
```

**Else free mode:**
```js
q = parseExpr(expression)
// if text contains a ÷ b, use that pair for restore demo
```

### 10.3 Prove reverse
```js
restored = q.mul(b)               // 100/3 × 3 = 100/1   ★ MAIN MULTIPLY
exactMatch = restored.equals(restoreTarget)
```

### 10.4 Format
```js
qStr   = q.toDecimalString(...)
qPlain = q.toRepeatingPlain()     // 33.(3)
exp    = q.expand()               // cycle info
```

### 10.5 Write main result onto the page
```js
els.quotient.innerHTML = q.toRepeatingHTML()
fraction = 100/3
kind = terminating OR "Repeats forever · period N"
els.restored = 100
badge = "Restored exactly" or "Mismatch"
```

### 10.6 Native JS column (not the real answer)
```js
na = Number("100"); nb = Number("3")
nq = na / nb          // float
nr = nq * nb          // often not exactly 100
```

### 10.7 Exact column
Same `q` and `restored` as 10.3.

### 10.8 History
Create a `<tr>`, `prepend` to the table.

### 10.9 `catch`
If any `throw` happened (empty, bad text, ÷ 0): show Error + message.

---

## Block 11 — `escapeHtml`

```js
function escapeHtml(s) { ... }
```

**When:** putting user text into `innerHTML` (history, meta).

**Completes:** stops `<` in input from breaking the page.

---

## Block 12 — start the machine

```js
els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  compute();
});

compute();   // first run with default 100 and 3
```

**Completes:**
1. Calculate button / Enter → `compute()`.
2. Immediate first answer on load.

---

## Call order for `100 ÷ 3`

```
page load
  → Block 7  els, mode
  → Block 8  listeners attached
  → Block 12 compute()

compute()
  → Block 3  fromDecimalString("100") → constructor → gcd
  → Block 3  fromDecimalString("3")
  → Block 4  div → 100/3
  → Block 4  mul → 100/1
  → Block 4  equals → true
  → Block 5  expand → 33 + repeat 3
  → Block 6  HTML / plain / fraction strings
  → Block 10 write DOM + history
DONE
```

Same path again every time you click **Calculate**.
