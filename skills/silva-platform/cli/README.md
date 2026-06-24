# forge

A zero-dependency domain generator for the create-platform architecture. Scaffolds a full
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
| `forge feature <name>` | type + service + validator + test |
| `forge service <name>` | type + service + validator |
| `forge type <name>` | type only |
| `forge undo` | removes the files from the last generation |
| `forge list` | shows the commands |

## Flags

| Flag | Effect |
|---|---|
| `--dir <root>` | target project root (default `.`) |
| `--with-adapter` | also scaffold a `Base<Name>Adapter` (ties into the service-adapter skill) |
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
packages/types/src/<kebab>.ts                       # the entity + DTOs
packages/core/src/domain/<kebab>/<Name>Service.ts    # extends BaseDomainService
packages/core/src/domain/<kebab>/<Name>Validator.ts  # pure validation (swap for Zod)
packages/core/tests/<kebab>.test.ts                  # create/patch/delete + validation
```

Then it prints the `Core.initialize({ services: [...] })` snippet to register the service.

## Editing templates

Templates live in `cli/templates/*.tmpl` with `{{Placeholder}}` tokens. Edit them to match
your project's conventions; the generator picks the changes up immediately. If a placeholder
is left unreplaced the generator throws rather than emit broken code.

## Verify

```bash
node --test test/cli.test.mjs   # 7 tests
```
