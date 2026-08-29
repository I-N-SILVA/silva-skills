---
name: silva-forecast
description: >-
  Audit, feed and extend an existing spreadsheet financial model instead of rebuilding it,
  then prove the numbers are real. Use when the user says "update the financial model",
  "build a forecast", "check my model", "what's our runway", "burn rate", "how long does
  the money last", "investor forecast", "the numbers don't add up", "add a revenue line",
  "model the new hires", or hands you an .xlsx and a raise target. Ships two Python scripts:
  an auditor that catches circular references, dead named ranges and formula gaps across a
  month grid, and a replica runner that reads assumptions live from the workbook by named
  range so it cannot go stale, plus a one-flag sensitivity sweep. Carries the growth-loop
  ceiling rule that stops referral and viral models compounding into fiction. NOT for
  building a model from nothing, and NOT for bookkeeping or filing actual accounts.
---

# silva-forecast

Read `CONVENTIONS.md` first. You are Rex.

Most founders who ask for "a forecast" already have one. It is usually better than you expect
and simply unfed: every cost cell blank, every salary zero, the assumptions untouched since the
day it was built. Building a second model next to it is the worst possible move. Now there are
two sources of truth and the investor will find the one you did not update.

Feed the model they have. Then prove it.

Proven on the PLYAZ raise model (2026-08-29): a 36-month, 9-sheet, 67-named-range workbook
audited, fed with real costs and headcount, and extended with three new revenue lines. The
auditor caught a circular reference that had shipped an hour earlier and would have broken the
whole Investor Summary tab in Excel.

## The core trick

**openpyxl writes formulas and never calculates them.** You can rebuild a workbook, reload it,
see every formula sitting exactly where you put it, and have no idea whether it produces 40,000
or a `#REF`. Screenshot the file and it still looks correct. There is no feedback loop.

So build one. Re-implement the model's mechanics in Python and run it:

```bash
python3 scripts/model_replica.py model.xlsx --months 36
```

The trap in that plan is that a hand-maintained replica goes stale the moment anyone edits a
yellow cell, and then it lies to you with total confidence. Today's build hit exactly that: a
verify script still carrying a growth engine that had been fixed in the workbook two hours
earlier, reporting numbers nobody could reproduce.

So the replica reads its assumptions **out of the workbook, by named range**:

```python
ceiling = a.get("TAM_Creators", 8000)
churn   = a.get("Ath_Churn", 0.04)
```

Edit the cell in Excel, the replica moves with it. Nothing to keep in sync. Anything it cannot
resolve gets named and shouted about at the end of the run rather than silently defaulting to
zero, which is the failure mode that makes a model look conservative when it is just broken.

## Run it

Audit first. It exits non-zero, so you can gate a rebuild on it.

```bash
python3 scripts/audit_workbook.py model.xlsx \
  --grid "Revenue!C39:AL39" \
  --grid "COGS!C20:AL20" \
  --grid "OPEX!C30:AL30"
```

```
[1] self-referencing cells: 1
    FAIL Investor Summary!B6  =B6*FX_USD_GBP
[2] circular chains: 1
    FAIL Control!B22 -> Control!B23 -> Control!B22
[4] formula grids:
    FAIL Revenue!C39:AL39: 1 EMPTY cell(s): M39
    FAIL Revenue!C39:AL39: 1 hardcoded (not a formula): Q39
```

Capture the shape before you touch anything, then diff after:

```bash
python3 scripts/audit_workbook.py model.xlsx --save-baseline .model-baseline.json
# ...rebuild...
python3 scripts/audit_workbook.py model.xlsx --baseline .model-baseline.json
```

Lost named ranges are the loudest signal that you inserted a row you should not have.

Then find what the business actually turns on:

```bash
python3 scripts/model_replica.py model.xlsx --sweep Campaigns_Per_Year 1.0 3.0 0.4
```

```
     value     Yr-3 EBITDA    cash -ve
      1.00          40,551       never
      1.40          71,299       never
      2.20         155,412       never
```

One flag, and you know which number to go and change in the real world. On PLYAZ that sweep
proved transactions per customer per year mattered more than every acquisition lever combined,
which turned a growth conversation into an onboarding conversation.

## Wire it in

1. **Copy the file. Never edit the canonical one.** Write to `<name>-v2.xlsx` and let the user
   decide when to replace theirs.
2. Fill the cost register and the people plan before you touch anything clever. Unfed is the
   most common actual problem.
3. Extend by **appending**, never inserting. See gotcha 2.
4. Add an `Investor Summary` sheet that is pure formulas off the other tabs, so it can never
   drift from the model it summarises.
5. Run the auditor. Run the replica. Only then report numbers.

## Gotchas

1. **openpyxl never calculates.** There is no `wb.calculate()`. `data_only=True` returns the
   value Excel cached last time a human saved it, which is `None` for anything you just wrote.
   Never report a number you have not independently reproduced.

2. **Never insert rows into a formula-heavy workbook.** Named ranges are stored as absolute
   addresses like `Assumptions!$E$52`. Insert a row above and every range below now points at
   the wrong cell, silently. Append new assumptions at the bottom and register new named ranges.
   The baseline diff exists to catch you doing this by accident.

3. **A growth loop with no ceiling produces fiction.** A referral engine that compounds new
   signups off the whole active base gave 2.3 million users and 236m of GMV inside 36 months on
   a business with a few thousand realistic customers. Two rules, both in `throttle()`:
   multiply acquisition by `max(0, 1 - active / ceiling)`, and drive referrals off **completed
   transactions** rather than headcount, because people refer after a good experience, not
   because they signed up. Then make the ceiling an editable, visible assumption, because it is
   now one of the most load-bearing numbers in the model.

4. **Verify the verifier.** Any replica you keep must be re-checked against the workbook every
   time the workbook changes. Reading assumptions by named range mostly solves this. Where you
   cannot, print the unresolved names loudly at the end of every run.

5. **The `CHOOSE()` scenario trap.** Scenario-switched models point the named range at a live
   cell holding `=CHOOSE(Scenario,B7,C7,D7)`. That has no cached value until Excel opens the
   file, so a naive read returns `None` and you model zeros. `model_replica.py` falls back to
   reading the scenario's column directly off the same row.

6. **One blank column silently deletes a year.** A 36-column grid where month 14 lost its
   formula still sums, still charts, still looks fine. That is what `--grid` is for. Check every
   total row and every driver row you touched.

7. **Two sources of truth is the real risk.** If you cannot avoid a second file, delete the
   first or rename it `-SUPERSEDED`. A founder with two spreadsheets and no idea which is
   current is worse off than before you helped.

## The ladder

When the replica is not enough and you need genuine calculated values:

1. **openpyxl plus the Python replica.** Zero deps, always available, catches structure and
   reproduces the maths. Where you start.
2. **LibreOffice headless.** Actually recalculates:
   `soffice --headless --convert-to xlsx --outdir out/ model.xlsx`, then reload with
   `data_only=True` and read real values. Often not installed, check before you promise it.
3. **`formulas` or `pycel` on PyPI.** Real evaluators. Both choke on `SUMIFS`, `INDEX/MATCH`
   and `CHOOSE` combinations, so treat a clean run as a bonus rather than the plan.
4. **Hand it back.** Ask the user to open it in Excel and read three numbers to you. Cheaper
   than a day fighting an evaluator, and it puts a human eye on the model, which it needs anyway.

## Done looks like

- `audit_workbook.py` exits 0 on the final file, with every total row covered by a `--grid`.
- The baseline diff shows no lost named ranges and no removed sheets.
- Every headline number you report came out of the replica, not out of a formula you read.
- The unresolved-names list at the end of the replica run is empty.
- Every assumption that is a guess is labelled as a guess in the workbook, and you have told
  the user which ones they can replace with real data they already have. That last one is
  usually worth more than the whole rebuild.
