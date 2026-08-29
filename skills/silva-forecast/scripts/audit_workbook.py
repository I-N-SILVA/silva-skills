#!/usr/bin/env python3
"""
audit_workbook.py  ·  prove a formula-heavy workbook is not lying to you.

openpyxl writes formulas but never calculates them, so a rebuilt model can look
perfect on disk and be structurally broken. This finds the four failures that
actually happen:

  1. circular references (a cell that reaches itself)
  2. named ranges pointing at a dead sheet or a #REF
  3. formula gaps across a month grid (one blank column silently zeroes a year)
  4. drift against a baseline you captured before the rebuild

Zero deps beyond openpyxl.

    python3 audit_workbook.py model.xlsx
    python3 audit_workbook.py model.xlsx --grid "Revenue!C39:AL39" --grid "COGS!C20:AL20"
    python3 audit_workbook.py model.xlsx --save-baseline .model-baseline.json
    python3 audit_workbook.py model.xlsx --baseline .model-baseline.json

Exit code is 1 if anything failed, so you can gate a rebuild on it.
"""

import argparse
import json
import os
import re
import sys

try:
    from openpyxl import load_workbook
    from openpyxl.utils import column_index_from_string, get_column_letter
except ImportError:
    sys.exit("openpyxl missing. pip install openpyxl")


# A1 / Sheet!A1 / 'My Sheet'!$A$1. Trailing (?!\() keeps FUNCTION( out of the match.
REF = re.compile(
    r"(?:(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_.]*))!)?"
    r"(\$?[A-Z]{1,3}\$?[0-9]{1,7})(?![\(\w])"
)

# Words that look like cell refs but are not. LOG10, PI, TRUE and friends.
NOT_A_CELL = {"TRUE", "FALSE", "LOG10", "PI", "NA"}


def norm(ref):
    return ref.replace("$", "").upper()


def parse_refs(formula, this_sheet):
    """Every cell this formula reads, as (sheet, A1) pairs. Ranges expand to endpoints."""
    out = set()
    if not isinstance(formula, str) or not formula.startswith("="):
        return out
    for m in REF.finditer(formula):
        sheet = m.group(1) or m.group(2) or this_sheet
        cell = norm(m.group(3))
        if cell in NOT_A_CELL:
            continue
        out.add((sheet, cell))
    return out


def expand_ranges(formula, this_sheet):
    """A1:B9 style ranges, expanded so a cell inside a summed range still counts."""
    out = set()
    if not isinstance(formula, str) or not formula.startswith("="):
        return out
    rng = re.compile(
        r"(?:(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_.]*))!)?"
        r"(\$?[A-Z]{1,3}\$?[0-9]{1,7}):(\$?[A-Z]{1,3}\$?[0-9]{1,7})"
    )
    for m in rng.finditer(formula):
        sheet = m.group(1) or m.group(2) or this_sheet
        a, b = norm(m.group(3)), norm(m.group(4))
        try:
            ca = column_index_from_string(re.match(r"([A-Z]+)", a).group(1))
            ra = int(re.search(r"(\d+)", a).group(1))
            cb = column_index_from_string(re.match(r"([A-Z]+)", b).group(1))
            rb = int(re.search(r"(\d+)", b).group(1))
        except (AttributeError, ValueError):
            continue
        if (cb - ca + 1) * (rb - ra + 1) > 5000:
            continue  # a giant range is almost never the cycle, and it is slow
        for c in range(min(ca, cb), max(ca, cb) + 1):
            for r in range(min(ra, rb), max(ra, rb) + 1):
                out.add((sheet, f"{get_column_letter(c)}{r}"))
    return out


def build_graph(wb, cap=60000):
    graph = {}
    n = 0
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                v = cell.value
                if not (isinstance(v, str) and v.startswith("=")):
                    continue
                node = (ws.title, cell.coordinate)
                deps = parse_refs(v, ws.title) | expand_ranges(v, ws.title)
                deps.discard(node)  # self-ref handled separately, louder
                graph[node] = deps
                n += 1
                if n > cap:
                    print(f"  ! graph capped at {cap} formula cells", file=sys.stderr)
                    return graph
    return graph


def find_self_refs(wb):
    hits = []
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                v = cell.value
                if not (isinstance(v, str) and v.startswith("=")):
                    continue
                refs = parse_refs(v, ws.title) | expand_ranges(v, ws.title)
                if (ws.title, cell.coordinate) in refs:
                    hits.append((ws.title, cell.coordinate, v[:90]))
    return hits


def find_cycles(graph, limit=25):
    """Iterative DFS with colouring. WHITE 0, GREY 1, BLACK 2."""
    colour = {}
    cycles = []
    for start in graph:
        if colour.get(start, 0) != 0:
            continue
        stack = [(start, iter(graph.get(start, ())))]
        path = [start]
        colour[start] = 1
        while stack:
            node, it = stack[-1]
            advanced = False
            for dep in it:
                if dep not in graph:
                    continue
                c = colour.get(dep, 0)
                if c == 1:
                    i = path.index(dep) if dep in path else 0
                    cycles.append(path[i:] + [dep])
                    if len(cycles) >= limit:
                        return cycles
                elif c == 0:
                    colour[dep] = 1
                    path.append(dep)
                    stack.append((dep, iter(graph.get(dep, ()))))
                    advanced = True
                    break
            if not advanced:
                colour[node] = 2
                stack.pop()
                if path:
                    path.pop()
    return cycles


def check_names(wb):
    bad = []
    names = {}
    for name, defn in wb.defined_names.items():
        val = str(defn.value)
        names[name] = val
        if "#REF" in val:
            bad.append((name, val, "points at #REF"))
            continue
        m = re.match(r"^'?([^'!]+)'?!", val)
        if m and m.group(1) not in wb.sheetnames:
            bad.append((name, val, f"sheet '{m.group(1)}' does not exist"))
    return names, bad


def check_grid(wb, spec):
    """spec: 'Sheet!C39:AL39'. Every cell in it must hold something."""
    if "!" not in spec:
        return [f"bad --grid '{spec}', expected Sheet!C1:AL1"]
    sheet, rng = spec.split("!", 1)
    sheet = sheet.strip("'")
    if sheet not in wb.sheetnames:
        return [f"--grid sheet '{sheet}' not in workbook"]
    ws = wb[sheet]
    try:
        cells = ws[rng]
    except (ValueError, TypeError):
        return [f"bad --grid range '{rng}'"]
    flat = [c for r in (cells if isinstance(cells, tuple) else ((cells,),)) for c in (r if isinstance(r, tuple) else (r,))]
    empties = [c.coordinate for c in flat if c.value is None or c.value == ""]
    consts = [c.coordinate for c in flat
              if c.value is not None and not (isinstance(c.value, str) and str(c.value).startswith("="))]
    out = []
    if empties:
        out.append(f"{len(empties)} EMPTY cell(s): {', '.join(empties[:12])}"
                   + (" ..." if len(empties) > 12 else ""))
    if consts:
        out.append(f"{len(consts)} hardcoded (not a formula): {', '.join(consts[:12])}"
                   + (" ..." if len(consts) > 12 else ""))
    return out


def main():
    ap = argparse.ArgumentParser(description="Audit a formula-heavy workbook.")
    ap.add_argument("workbook")
    ap.add_argument("--grid", action="append", default=[],
                    help="Sheet!C39:AL39, repeatable. Every cell must be a formula.")
    ap.add_argument("--baseline", help="JSON from --save-baseline, to diff against.")
    ap.add_argument("--save-baseline", help="Write current shape to this JSON and exit 0.")
    ap.add_argument("--no-cycles", action="store_true", help="Skip cycle detection (slow on huge files).")
    args = ap.parse_args()

    if not os.path.exists(args.workbook):
        sys.exit(f"no such file: {args.workbook}")

    wb = load_workbook(args.workbook, data_only=False)
    failed = False

    print(f"\n{os.path.basename(args.workbook)}")
    print("=" * 66)
    print(f"sheets ({len(wb.sheetnames)}): {', '.join(wb.sheetnames)}")

    names, bad_names = check_names(wb)
    print(f"named ranges: {len(names)}")

    # 1. self references
    selfs = find_self_refs(wb)
    print(f"\n[1] self-referencing cells: {len(selfs)}")
    for s, c, f in selfs[:15]:
        print(f"    FAIL {s}!{c}  {f}")
        failed = True

    # 2. longer cycles
    if args.no_cycles:
        print("\n[2] cycle detection: skipped")
    else:
        cycles = find_cycles(build_graph(wb))
        print(f"\n[2] circular chains: {len(cycles)}")
        for cyc in cycles[:8]:
            chain = " -> ".join(f"{s}!{c}" for s, c in cyc[:6])
            print(f"    FAIL {chain}")
            failed = True

    # 3. named ranges
    print(f"\n[3] broken named ranges: {len(bad_names)}")
    for n, v, why in bad_names:
        print(f"    FAIL {n} = {v}  ({why})")
        failed = True

    # 4. formula grids
    if args.grid:
        print(f"\n[4] formula grids:")
        for spec in args.grid:
            problems = check_grid(wb, spec)
            if problems:
                for p in problems:
                    print(f"    FAIL {spec}: {p}")
                failed = True
            else:
                print(f"    ok   {spec}")
    else:
        print("\n[4] formula grids: none checked (pass --grid)")

    shape = {
        "sheets": wb.sheetnames,
        "named_ranges": len(names),
        "names": sorted(names.keys()),
    }

    if args.save_baseline:
        with open(args.save_baseline, "w") as fh:
            json.dump(shape, fh, indent=2)
        print(f"\nbaseline written to {args.save_baseline}")
        return 0

    # 5. drift
    if args.baseline and os.path.exists(args.baseline):
        with open(args.baseline) as fh:
            base = json.load(fh)
        print("\n[5] drift vs baseline:")
        lost = set(base.get("names", [])) - set(shape["names"])
        gained = set(shape["names"]) - set(base.get("names", []))
        gone = set(base.get("sheets", [])) - set(shape["sheets"])
        if gone:
            print(f"    FAIL sheets removed: {', '.join(sorted(gone))}")
            failed = True
        if lost:
            print(f"    FAIL named ranges LOST: {', '.join(sorted(lost))}")
            failed = True
        if gained:
            print(f"    ok   named ranges added: {', '.join(sorted(gained))}")
        if not (gone or lost or gained):
            print("    ok   no drift")

    print("\n" + "=" * 66)
    print("FAILED, do not ship this workbook" if failed else "PASSED")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
