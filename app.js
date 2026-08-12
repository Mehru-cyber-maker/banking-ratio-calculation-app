/**
 * Exact rational arithmetic so (a / b) * b === a always holds.
 */

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

class Rational {
  constructor(num, den = 1n) {
    if (den === 0n) throw new Error("Division by zero");
    if (den < 0n) {
      num = -num;
      den = -den;
    }
    const g = gcd(num, den);
    this.n = num / g;
    this.d = den / g;
  }

  static fromDecimalString(s) {
    s = String(s).trim().replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/");
    if (!s) throw new Error("Empty number");
    const neg = s.startsWith("-");
    if (neg || s.startsWith("+")) s = s.slice(1);

    // Repeating notation: 0.(3)  or  33.3(3)  or  0.1(6)
    const rep = s.match(/^(\d+)(?:\.(\d*))?\((\d+)\)$/);
    if (rep) {
      const intPart = rep[1];
      const non = rep[2] || "";
      const cycle = rep[3];
      // value = int.non + cycle/9..9 / 10^len(non)
      const nines = BigInt("9".repeat(cycle.length));
      const scale = 10n ** BigInt(non.length);
      const head = Rational.fromDecimalString((neg ? "-" : "") + intPart + (non ? "." + non : ""));
      const cycleVal = new Rational(BigInt(cycle), nines * scale);
      return neg ? head.sub(cycleVal) : head.add(cycleVal);
    }

    if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`Invalid number: ${s}`);
    const [intPart, frac = ""] = s.split(".");
    const digits = (intPart + frac).replace(/^0+(?=\d)/, "") || "0";
    const den = 10n ** BigInt(frac.length);
    let num = BigInt(digits);
    if (neg) num = -num;
    return new Rational(num, den);
  }

  mul(other) {
    return new Rational(this.n * other.n, this.d * other.d);
  }

  div(other) {
    if (other.n === 0n) throw new Error("Division by zero");
    return new Rational(this.n * other.d, this.d * other.n);
  }

  add(other) {
    return new Rational(this.n * other.d + other.n * this.d, this.d * other.d);
  }

  sub(other) {
    return new Rational(this.n * other.d - other.n * this.d, this.d * other.d);
  }

  equals(other) {
    return this.n === other.n && this.d === other.d;
  }

  /**
   * Long-division expansion. Detects the repeating cycle when a remainder repeats.
   * Returns { sign, int, nonRepeat, repeat, terminating }
   */
  expand() {
    const neg = this.n < 0n;
    let n = this.n < 0n ? -this.n : this.n;
    const d = this.d;
    const intPart = (n / d).toString();
    let rem = n % d;
    if (rem === 0n) {
      return { sign: neg ? "-" : "", int: intPart, nonRepeat: "", repeat: "", terminating: true };
    }
    const seen = new Map();
    let frac = "";
    while (rem !== 0n) {
      if (seen.has(rem)) {
        const start = seen.get(rem);
        return {
          sign: neg ? "-" : "",
          int: intPart,
          nonRepeat: frac.slice(0, start),
          repeat: frac.slice(start),
          terminating: false,
        };
      }
      seen.set(rem, frac.length);
      rem *= 10n;
      frac += (rem / d).toString();
      rem %= d;
      if (frac.length > 5000) {
        return { sign: neg ? "-" : "", int: intPart, nonRepeat: frac, repeat: "", terminating: true };
      }
    }
    return { sign: neg ? "-" : "", int: intPart, nonRepeat: frac, repeat: "", terminating: true };
  }

  toRepeatingHTML() {
    const e = this.expand();
    const prefix = `${e.sign}${e.int}`;
    if (e.terminating) {
      if (!e.nonRepeat) return prefix;
      return `${prefix}.${e.nonRepeat}`;
    }
    const nr = e.nonRepeat;
    const r = e.repeat;
    return `${prefix}.${nr}<span class="rep" title="repeats forever">${r}</span>`;
  }

  toRepeatingPlain() {
    const e = this.expand();
    const prefix = `${e.sign}${e.int}`;
    if (e.terminating) {
      return e.nonRepeat ? `${prefix}.${e.nonRepeat}` : prefix;
    }
    return `${prefix}.${e.nonRepeat}(${e.repeat})`;
  }

  toFractionString() {
    const neg = this.n < 0n ? "-" : "";
    const n = this.n < 0n ? -this.n : this.n;
    if (this.d === 1n) return neg + n.toString();
    return `${neg}${n}/${this.d}`;
  }

  /** First `places` fractional digits, no rounding (toward zero). */
  truncate(places) {
    const e = this.expand();
    let frac = e.nonRepeat + (e.repeat ? e.repeat.repeat(Math.ceil((places + 8) / Math.max(e.repeat.length, 1))) : "");
    frac = frac.slice(0, places);
    const s = `${e.sign}${e.int}${frac ? "." + frac : ""}`;
    return Rational.fromDecimalString(s || "0");
  }

  toDecimalString(places = 12, trim = true) {
    const neg = this.n < 0n;
    let n = this.n < 0n ? -this.n : this.n;
    const d = this.d;
    const intPart = n / d;
    let rem = n % d;
    let frac = "";
    for (let i = 0; i < places; i++) {
      rem *= 10n;
      frac += String(rem / d);
      rem %= d;
    }
    // round
    if (rem * 2n >= d) {
      // increment last digit with carry
      let carry = 1n;
      let chars = frac.split("").map((c) => BigInt(c));
      for (let i = chars.length - 1; i >= 0 && carry; i--) {
        const v = chars[i] + carry;
        chars[i] = v % 10n;
        carry = v / 10n;
      }
      let extra = carry;
      frac = chars.join("");
      let ip = intPart + extra;
      let out = (neg ? "-" : "") + ip.toString();
      if (places > 0) out += "." + frac;
      return trim ? trimZeros(out) : out;
    }
    let out = (neg ? "-" : "") + intPart.toString();
    if (places > 0) out += "." + frac;
    return trim ? trimZeros(out) : out;
  }
}

function trimZeros(s) {
  if (!s.includes(".")) return s;
  return s.replace(/\.?0+$/, "");
}

const $ = (id) => document.getElementById(id);

const els = {
  form: $("form"),
  dividend: $("dividend"),
  divisor: $("divisor"),
  expression: $("expression"),
  places: $("places"),
  placesOut: $("placesOut"),
  trimZeros: $("trimZeros"),
  quotient: $("quotient"),
  restored: $("restored"),
  matchBadge: $("matchBadge"),
  nativeLine: $("nativeLine"),
  nativeQ: $("nativeQ"),
  nativeR: $("nativeR"),
  nativeOk: $("nativeOk"),
  exactLine: $("exactLine"),
  exactQ: $("exactQ"),
  exactR: $("exactR"),
  exactOk: $("exactOk"),
  history: $("history"),
  swap: $("swap"),
  clear: $("clear"),
  clearHist: $("clearHist"),
};

let mode = "divide";

document.querySelectorAll(".mode").forEach((btn) => {
  btn.addEventListener("click", () => {
    mode = btn.dataset.mode;
    document.querySelectorAll(".mode").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelector(".divide-fields").classList.toggle("hidden", mode !== "divide");
    document.querySelector(".free-fields").classList.toggle("hidden", mode !== "free");
  });
});

els.places.addEventListener("input", () => {
  els.placesOut.textContent = els.places.value;
});

els.swap.addEventListener("click", () => {
  const a = els.dividend.value;
  els.dividend.value = els.divisor.value;
  els.divisor.value = a;
});

els.clear.addEventListener("click", () => {
  els.dividend.value = "";
  els.divisor.value = "";
  els.expression.value = "";
  els.quotient.textContent = "—";
  els.restored.textContent = "—";
  els.matchBadge.textContent = "—";
  els.matchBadge.className = "badge";
});

els.clearHist.addEventListener("click", () => {
  els.history.innerHTML = "";
});

function parseExpr(str) {
  // very small evaluator: a ± b ×|/ c  or a / b
  const s = str.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  const tokens = s.match(/[+\-]?(\d+(\.\d+)?)|[+\-*/]/g);
  if (!tokens) throw new Error("Could not parse expression");
  const values = [];
  const ops = [];
  const prec = { "+": 1, "-": 1, "*": 2, "/": 2 };
  const apply = () => {
    const b = values.pop();
    const a = values.pop();
    const op = ops.pop();
    if (op === "+") values.push(a.add(b));
    else if (op === "-") values.push(a.sub(b));
    else if (op === "*") values.push(a.mul(b));
    else values.push(a.div(b));
  };
  for (const t of tokens) {
    if (/^[+\-]?(\d)/.test(t) && t.length > 1 || /^\d/.test(t)) {
      values.push(Rational.fromDecimalString(t));
    } else {
      while (ops.length && prec[ops[ops.length - 1]] >= prec[t]) apply();
      ops.push(t);
    }
  }
  while (ops.length) apply();
  if (values.length !== 1) throw new Error("Invalid expression");
  return values[0];
}

function compute() {
  const places = Number(els.places.value);
  const trim = els.trimZeros.checked;

  try {
    let a, b, q, exprLabel, restoreTarget;

    if (mode === "divide") {
      a = Rational.fromDecimalString(els.dividend.value);
      b = Rational.fromDecimalString(els.divisor.value);
      q = a.div(b);
      exprLabel = `${els.dividend.value.trim()} ÷ ${els.divisor.value.trim()}`;
      restoreTarget = a;
    } else {
      q = parseExpr(els.expression.value);
      // For free mode, restore demo uses last / pair if present
      const m = els.expression.value.replace(/×/g, "*").replace(/÷/g, "/").match(/([0-9.]+)\s*\/\s*([0-9.]+)/);
      if (m) {
        a = Rational.fromDecimalString(m[1]);
        b = Rational.fromDecimalString(m[2]);
        restoreTarget = a;
        exprLabel = els.expression.value.trim();
      } else {
        a = q;
        b = new Rational(1n, 1n);
        restoreTarget = q;
        exprLabel = els.expression.value.trim();
      }
    }

    const restored = q.mul(b);
    const exactMatch = restored.equals(restoreTarget);

    const qStr = q.toDecimalString(places, trim);
    const rStr = restored.toDecimalString(places, trim);
    const qPlain = q.toRepeatingPlain();
    const exp = q.expand();

    els.quotient.innerHTML = q.toRepeatingHTML();
    const meta = $("repeatMeta");
    const fracEl = $("fraction");
    const kindEl = $("kind");
    fracEl.textContent = q.toFractionString();
    if (exp.terminating) {
      kindEl.textContent = "Terminating decimal";
      meta.textContent = "Finite digits after the point — no cycle.";
    } else {
      kindEl.textContent = `Repeats forever · period ${exp.repeat.length}`;
      const shown = exp.repeat.length > 80 ? exp.repeat.slice(0, 80) + "…" : exp.repeat;
      meta.innerHTML = `Written <code>${escapeHtml(qPlain)}</code> — the block <strong>${escapeHtml(shown)}</strong> repeats infinitely. Stored as a fraction, so × divisor is still exact.`;
    }
    els.restored.textContent = restored.toRepeatingPlain();
    els.matchBadge.textContent = exactMatch ? "Restored exactly" : "Mismatch";
    els.matchBadge.className = "badge " + (exactMatch ? "ok" : "no");

    // Native IEEE comparison
    const na = Number(mode === "divide" ? els.dividend.value : (a.toDecimalString(20, true)));
    const nb = Number(mode === "divide" ? els.divisor.value : (b.toDecimalString(20, true)));
    const nq = na / nb;
    const nr = nq * nb;
    const nativeOk = Object.is(nr, na) || Math.abs(nr - na) === 0;

    els.nativeLine.textContent = `${na} / ${nb}`;
    els.nativeQ.textContent = String(nq);
    els.nativeR.textContent = String(nr);
    els.nativeOk.textContent = nativeOk ? "Native also exact" : "Native lost precision";
    els.nativeOk.className = nativeOk ? "ok" : "fail";

    els.exactLine.textContent = exprLabel;
    els.exactQ.innerHTML = q.toRepeatingHTML();
    els.exactR.textContent = restored.toRepeatingPlain();
    els.exactOk.textContent = exactMatch ? "Exact restore" : "Check inputs";
    els.exactOk.className = exactMatch ? "ok" : "fail";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(exprLabel)}</td>
      <td>${escapeHtml(qStr)}</td>
      <td>${escapeHtml(rStr)}</td>
      <td>${escapeHtml(String(nr))}</td>
      <td class="${exactMatch ? "yes" : "no"}">${exactMatch ? "Yes" : "No"}</td>
    `;
    els.history.prepend(tr);
  } catch (err) {
    els.quotient.textContent = "Error";
    els.restored.textContent = err.message;
    els.matchBadge.textContent = "Failed";
    els.matchBadge.className = "badge no";
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  compute();
});

compute();
