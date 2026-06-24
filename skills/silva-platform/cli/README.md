# forge

A zero-dependency domain generator for the silva-platform architecture. Scaffolds a full
feature following the `BaseDomainService` pattern so every feature looks like every other
feature. This is the platform answer to Plyaz's `pnpm generate`.

## Install

It is a single Node ESM file, no build, no deps. Either:

```bash
# run directly
node cli/forge.mjs feature campaign

# or symlink onto PATH
chmod +x cli/forge.mjs && ln -s "$PWD/cli/forge.mjs" /usr/local/bin/forge
forge feature campaign

# or wire a package.json script
# "scripts": { "generate": "node cli/forge.mjs" }  ->  pnpm generate feature campaign
```

## Commands

| Command | Emits |
|---|---|
| `forge feature <name>` | full stack: type + service + validator + NestJS controller + module + frontend hook + test |
| `forge service <name>` | type + service + validator |
| `forge type <name>` | type only |
| `forge undo` | removes the files from the last generation |
| `forge list` | shows the commands |

## Flags

| Flag | Effect |
|---|---|
| `--dir <root>` | target project root (default `.`) |
| `--backend-only` | feature without the frontend hook (type + service + validator + controller + module + test) |
| `--frontend-only` | feature without the NestJS layer (type + service + validator + hook + test) |
| `--with-adapter` | also scaffold a `Base<Name>Adapter` (ties into the silva-adapter skill) |
| `--dry` | print what would be created, write nothing |
| `--force` | overwrite existing files (default skips them) |

## Naming

Any casing works. `campaign`, `campaigns`, `user-profile`, `userProfile` all normalize:

| Token | `forge feature campaign` | `forge feature user-profile` |
|---|---|---|
| `{{Name}}` | `Campaign` | `UserProfile` |
| `{{name}}` | `campaign` | `userProfile` |
| `{{Names}}` / `{{names}}` / `{{key}}` | `Campaigns` / `campaigns` | `UserProfiles` / `userProfiles` |
| `{{kebab}}` | `campaign` | `user-profile` |
| `{{CONST}}` | `CAMPAIGN` | `USER_PROFILE` |

## What a feature generates

```
packages/types/src/<kebab>.ts                          # the entity + DTOs              (shared)
packages/core/src/domain/<kebab>/<Name>Service.ts       # extends BaseDomainService      (shared)
packages/core/src/domain/<kebab>/<Name>Validator.ts     # pure validation (swap for Zod) (shared)
packages/core/src/backend/<kebab>/<Name>Controller.ts   # thin NestJS controller         (backend)
packages/core/src/backend/<kebab>/<Name>Module.ts       # NestJS module                  (backend)
packages/core/src/frontend/<kebab>/use<Names>.ts        # React hook (data + loading)    (frontend)
packages/core/tests/<kebab>.test.ts                     # create/patch/delete + validation (shared)
```

Then it prints the wiring for all three layers: the `Core.initialize({ services })` snippet,
the `@Module({ imports: [<Name>Module] })` line (routes land at `/api/v1/<key>`), and the
`use<Names>()` call site. Use `--backend-only` / `--frontend-only` to trim a layer.

The controller and hook import `@nestjs/*` and `react`, so they compile only inside an app
that has those deps (exactly like Plyaz controllers live in `core/backend`). The generated
test covers the domain service, which runs against platform-kit with no extra deps.

## Editing templates

Templates live in `cli/templates/*.tmpl` with `{{Placeholder}}` tokens. Edit them to match
your project's conventions; the generator picks the changes up immediately. If a placeholder
is left unreplaced the generator throws rather than emit broken code.

## Verify

```bash
node --test test/cli.test.mjs   # 7 tests
```
