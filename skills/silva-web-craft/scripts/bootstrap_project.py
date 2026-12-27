#!/usr/bin/env python3
"""Install the original Web Craft kit in one project without overwriting content."""
import argparse
from pathlib import Path
import shutil
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    args = parser.parse_args()
    source = Path(__file__).resolve().parents[1]
    project = args.project.expanduser().resolve()
    if not project.is_dir():
        parser.error("Create the project directory first.")
    destination = project / ".agents/skills/silva-web-craft"
    copies = [(source / "assets/DESIGN.template.md", project / "DESIGN.md"),
              (source / "assets/WEBSITE-RULES.md", project / "docs/WEBSITE-RULES.md")]
    # Preflight every write before creating any files. Never traverse a symlink
    # in a destination prefix into another project.
    for target in [destination] + [b for _, b in copies]:
        for parent in [target] + list(target.parents):
            if parent == project.parent:
                break
            if parent.is_symlink():
                parser.error("Refusing symlink destination: " + str(parent))
        if target.exists():
            parser.error("Already exists; left untouched: " + str(target))
    try:
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(source, destination, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        for original, target in copies:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(original, target)
    except OSError as error:
        print("Installation interrupted; inspect the destination before retrying: " + str(error), file=sys.stderr)
        return 1
    print("Installed project-scoped skill: " + str(destination))
    print("Fill DESIGN.md. Existing AGENTS.md was not modified.")
    print("Suggested project rule: For website work, use .agents/skills/silva-web-craft/SKILL.md and docs/WEBSITE-RULES.md.")
    print("Restart or open a new agent turn if the host needs to discover the skill.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
