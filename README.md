## Usage

This project uses [bun](https://bun.sh) for installs and scripts - `bun.lock` is the only lockfile.

```bash
$ bun install
```

## Available Scripts

| command                              | what                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------- |
| `bun run dev`                        | dev server at <https://dev-photos.mikeandwan.us:3000> (must be port 3000 - see `CLAUDE.md`) |
| `bun run test`                       | vitest                                                                                      |
| `bun run lint` / `bun run typecheck` | eslint / tsc                                                                                |
| `bun run format`                     | prettier                                                                                    |
| `bun run build`                      | production build to `dist/`                                                                 |

## Agent Skills

The agent skills this project uses are listed in `skills-lock.json`, and are not committed. Most of them ship inside npm dependencies (Solid, its diagnostics, and TanStack Router) and are linked from `node_modules`, so they always match the installed versions. To install them on a new machine, after `bun install`:

```bash
bunx skills install -a claude-code
bunx skills sync -y -a claude-code --exclude "@solidjs/web#server-components"
```

`install` restores everything, but it has no `--exclude`, so it also brings in `@solidjs/web`'s `server-components`. The `sync` removes that again, because this app does not render on the server. After a dependency update that ships new skill versions, run the same `sync` to relink them and refresh `skills-lock.json`.

## Deployment

You can deploy the `dist` folder to any static host provider (netlify, surge, now, etc.)
