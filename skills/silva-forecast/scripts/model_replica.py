#!/usr/bin/env python3
"""
model_replica.py  ·  the independent check that openpyxl cannot give you.

openpyxl writes formulas and never calculates them. So after a rebuild you have a
workbook full of plausible-looking formulas and no idea what they produce. The fix
is to re-implement the model's mechanics in Python and run it.

The trap: a hand-maintained replica goes stale the moment someone edits the
workbook, and then it lies to you confidently. So this reads its assumptions
STRAIGHT OUT OF THE WORKBOOK by named range. Edit a yellow cell in Excel and the
replica moves with it. There is nothing to keep in sync.

    python3 model_replica.py model.xlsx
    python3 model_replica.py model.xlsx --months 36 --scenario 2
    python3 model_replica.py model.xlsx --sweep Campaigns_Per_Year 1.0 3.0 0.2

Edit STEP() for your business. Everything above it is scaffolding you keep.
"""

import argparse
import re
import sys

try:
    from openpyxl import load_workbook
except ImportError:
    sys.exit("openpyxl missing. pip install openpyxl")


# ─────────────────────────────────────────────────────────────────────────────
# 1. Pull assumptions out of the workbook so the replica cannot drift.
# ─────────────────────────────────────────────────────────────────────────────

class Assumptions:
    """Named ranges, read as live values. wb must be loaded data_only=False for
    formulas and data_only=True for cached values, so we open it twice."""

    def __init__(self, path, scenario=None):
        self.path = path
        self.formula_wb = load_workbook(path, data_only=False)
        try:
            self.value_wb = load_workbook(path, data_only=True)
        except Exception:
            self.value_wb = None
        self.scenario = scenario
        self._cache = {}
        self.unresolved = []

    def _locate(self, name):
        if name not in self.formula_wb.defined_names:
            return None
        raw = str(self.formula_wb.defined_names[name].value)
        m = re.match(r"^'?([^'!]+)'?!\$?([A-Z]{1,3})\$?(\d+)$", raw)
        if not m:
            return None
        return m.group(1), f"{m.group(2)}{m.group(3)}"

    def get(self, name, default=None):
        """Value of a named range. Falls back through: cached value, the
        scenario column behind a CHOOSE(), then default."""
        if name in self._cache:
            return self._cache[name]
        loc = self._locate(name)
        if not loc:
            self.unresolved.append(name)
            self._cache[name] = default
            return default
        sheet, cell = loc

        # cached calculated value, if Excel has ever opened and saved the file
        if self.value_wb and sheet in self.value_wb.sheetnames:
            v = self.value_wb[sheet][cell].value
            if isinstance(v, (int, float)):
                self._cache[name] = v
                return v

        # not calculated. If it is =CHOOSE(Scenario,B7,C7,D7), read the column
        # for the scenario we want directly.
        f = self.formula_wb[sheet][cell].value
        if isinstance(f, str) and f.upper().startswith("=CHOOSE("):
            args = re.findall(r"\$?([A-Z]{1,3})\$?(\d+)", f)
            # first match is the Scenario ref itself if it is a cell, so filter
            # to refs on this row only
            row = re.search(r"(\d+)", cell).group(1)
            cols = [c for c, r in args if r == row]
            idx = (self.scenario or 2) - 1
            if 0 <= idx < len(cols):
                v = self.formula_wb[sheet][f"{cols[idx]}{row}"].value
                if isinstance(v, (int, float)):
                    self._cache[name] = v
                    return v

        if isinstance(f, (int, float)):
            self._cache[name] = f
            return f

        self.unresolved.append(name)
        self._cache[name] = default
        return default

    def require(self, *names):
        """Fail loudly rather than silently modelling zeros."""
        missing = [n for n in names if self.get(n) is None]
        if missing:
            sys.exit("cannot read from workbook: " + ", ".join(missing)
                     + "\nAdd them as named ranges, or pass defaults to .get().")


# ─────────────────────────────────────────────────────────────────────────────
# 2. The one growth rule you must not get wrong.
# ─────────────────────────────────────────────────────────────────────────────

def throttle(active, ceiling):
    """Serviceable-market ceiling as a logistic brake.

    WITHOUT THIS a referral or viral loop compounds forever. A real build
    produced 2.3 million users and 236m of GMV inside 36 months because new
    signups fed off the whole active base with no cap. The model was fiction and
    it looked fine in the spreadsheet.

    Two rules:
      1. Always multiply new acquisition by throttle(active, ceiling).
      2. Drive referrals off COMPLETED transactions, not off headcount. People
         refer after a good experience, not because they signed up.
    """
    if not ceiling:
        return 1.0
    return max(0.0, 1.0 - active / ceiling)


# ─────────────────────────────────────────────────────────────────────────────
# 3. EDIT THIS. One month of your business.
# ─────────────────────────────────────────────────────────────────────────────

def STEP(m, s, a):
    """Advance one month.

    m: month number, 1-indexed.
    s: mutable state dict, carried between months.
    a: Assumptions, reads live from the workbook.

    Return a dict of this month's flows. Keys ending in _rev are summed as
    revenue, _cost as cost. Everything else is carried for reporting.
    """
    ceiling = a.get("TAM_Creators", 8000)

    if m == 1:
        s["new"] = a.get("Ath_New_M1", 10)
        s["active"] = s["new"]
        s["completed"] = 0.0
    else:
        referred = s["completed"] * a.get("Ref_Invites_Per", 0) * a.get("Ref_Conversion", 0)
        organic = s["new"] * (1 + a.get("Ath_New_Growth", 0.05))
        s["new"] = (organic + referred) * throttle(s["active"], ceiling)
        s["active"] = max(0.0, s["active"] + s["new"] - s["active"] * a.get("Ath_Churn", 0.04))

    txns = s["active"] * a.get("Ath_Activation", 0.35) * a.get("Campaigns_Per_Year", 1.4) / 12
    s["completed"] = txns

    gross = txns * a.get("Goal_Athlete", 1000) * a.get("Funded_Pct", 0.5)
    fee_rev = gross * a.get("Fee_Free", 0.125)

    payment_cost = gross * a.get("Stripe_Pct", 0.015)
    people_cost = s.get("people", 0.0)

    return {
        "active": s["active"],
        "txns": txns,
        "gross": gross,
        "fee_rev": fee_rev,
        "payment_cost": payment_cost,
        "people_cost": people_cost,
    }


# ─────────────────────────────────────────────────────────────────────────────
# 4. Runner. Leave alone.
# ─────────────────────────────────────────────────────────────────────────────

def run(a, months=36, people=None, funding=None, opening_cash=0.0):
    s = {"people": 0.0}
    funding = funding or {}
    cash = opening_cash
    rows, neg, low = [], None, None
    years = {}

    for m in range(1, months + 1):
        y = (m - 1) // 12 + 1
        years.setdefault(y, {"rev": 0.0, "cost": 0.0, "ebitda": 0.0})
        s["people"] = people(m) if callable(people) else 0.0

        f = STEP(m, s, a)
        rev = sum(v for k, v in f.items() if k.endswith("_rev"))
        cost = sum(v for k, v in f.items() if k.endswith("_cost"))
        ebitda = rev - cost

        cash += ebitda + funding.get(m, 0)
        if cash < 0 and neg is None:
            neg = m
        low = cash if low is None else min(low, cash)

        years[y]["rev"] += rev
        years[y]["cost"] += cost
        years[y]["ebitda"] += ebitda
        rows.append({"m": m, "rev": rev, "cost": cost, "ebitda": ebitda, "cash": cash, **f})

    return {"rows": rows, "years": years, "cash_negative_month": neg, "lowest_cash": low}


def report(res, months):
    print(f"\n{'M':>3}{'active':>10}{'txns':>9}{'rev':>11}{'cost':>11}{'EBITDA':>12}{'cash':>13}")
    for r in res["rows"]:
        if r["m"] <= 3 or r["m"] % 6 == 0 or r["m"] == months:
            print(f"{r['m']:>3}{r.get('active', 0):>10,.0f}{r.get('txns', 0):>9.1f}"
                  f"{r['rev']:>11,.0f}{r['cost']:>11,.0f}{r['ebitda']:>12,.0f}{r['cash']:>13,.0f}")
    print()
    for y, d in sorted(res["years"].items()):
        print(f"Year {y}: revenue {d['rev']:>12,.0f}   cost {d['cost']:>12,.0f}   EBITDA {d['ebitda']:>13,.0f}")
    print(f"\nlowest cash        : {res['lowest_cash']:,.0f}")
    print(f"cash goes negative : month {res['cash_negative_month'] or 'never'}")


def main():
    ap = argparse.ArgumentParser(description="Independent replica of a workbook model.")
    ap.add_argument("workbook")
    ap.add_argument("--months", type=int, default=36)
    ap.add_argument("--scenario", type=int, default=2, help="1 conservative, 2 base, 3 aggressive")
    ap.add_argument("--sweep", nargs=4, metavar=("NAME", "LO", "HI", "STEP"),
                    help="sweep one named range and print the EBITDA response")
    args = ap.parse_args()

    a = Assumptions(args.workbook, scenario=args.scenario)

    if args.sweep:
        name, lo, hi, step = args.sweep[0], float(args.sweep[1]), float(args.sweep[2]), float(args.sweep[3])
        print(f"\nsweeping {name}")
        print(f"{'value':>10}{'Yr-3 EBITDA':>16}{'cash -ve':>12}")
        v = lo
        while v <= hi + 1e-9:
            a._cache[name] = v
            res = run(a, args.months)
            y3 = res["years"].get(3, {}).get("ebitda", 0)
            print(f"{v:>10.2f}{y3:>16,.0f}{str(res['cash_negative_month'] or 'never'):>12}")
            v += step
        return 0

    res = run(a, args.months)
    report(res, args.months)

    if a.unresolved:
        print("\n! could not read from the workbook, defaults used:")
        print("  " + ", ".join(sorted(set(a.unresolved))))
        print("  Every one of these is a number you think you modelled and did not.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
