# Third-party skill content

Vendored, not linked: each was read in full before it went in, pinned to a commit, and stripped of anything that runs on its own (hooks, allowed-tools, load-time `!` commands; none were present). Em dashes were replaced to match house style. To update: clone at a new commit, diff, read the diff, re-vendor.

| silva skill | upstream | path | commit | licence |
|---|---|---|---|---|
| silva-web-quality | github.com/addyosmani/web-quality-skills | `skills/web-quality-audit` | `afa8da942115` | MIT |
| silva-web-quality | github.com/addyosmani/web-quality-skills | `skills/accessibility` | `afa8da942115` | MIT |
| silva-web-quality | github.com/addyosmani/web-quality-skills | `skills/core-web-vitals` | `afa8da942115` | MIT |
| silva-web-quality | github.com/addyosmani/web-quality-skills | `skills/performance` | `afa8da942115` | MIT |
| silva-web-quality | github.com/addyosmani/web-quality-skills | `skills/seo` | `afa8da942115` | MIT |
| silva-web-quality | github.com/addyosmani/web-quality-skills | `skills/best-practices` | `afa8da942115` | MIT |
| silva-cro | github.com/coreyhaines31/marketingskills | `skills/cro` | `47035bbd89c1` | MIT |
| silva-cro | github.com/coreyhaines31/marketingskills | `skills/schema` | `47035bbd89c1` | MIT |
| silva-local-seo | github.com/AgriciDaniel/claude-seo | `skills/seo-local` | `63e1a5905c70` | MIT |
| silva-local-seo | github.com/AgriciDaniel/claude-seo | `skills/seo-schema` | `63e1a5905c70` | MIT |
| silva-motion-qa | github.com/emilkowalski/skills | `skills/improve-animations` | `3ee2f065beba` | MIT |
| silva-motion-qa | github.com/emilkowalski/skills | `skills/fix-layout-shift` | `3ee2f065beba` | MIT |

Why vetting matters: a USENIX Security 2026 study (arXiv 2602.06547) found 157 malicious skills across public registries, mostly credential theft via bundled scripts and hidden instructions.
