# capq-queue

A local queue for caption jobs. `capq` records image paths in a JSON store,
moves each job through `pending`, `running`, `done` or `failed`, and exports
the queue as CSV. Everything stays on disk: no service, no npm install.

## Quick start

```sh
node --experimental-strip-types src/cli.ts add img/hero.png img/team.png --store q.json
node --experimental-strip-types src/cli.ts set 4f2c1a9b7e running --store q.json
node --experimental-strip-types src/cli.ts export --store q.json --out jobs.csv
```

## Commands

| Command | Arguments | What it does |
| --- | --- | --- |
| `add` | `<image...>` | Queues paths, skipping anything already stored |
| `list` | none | Prints id, status and path, oldest first |
| `set` | `<id\|image> <status>` | Moves a job; `running` bumps the attempt count |
| `summary` | none | Prints one count per status |
| `export` | none | Writes the queue as CSV |

## Options

| Flag | Default | Notes |
| --- | --- | --- |
| `--store` | `q.json` | Store path; parent directories are created |
| `--status` | unset | `list` filter, must be a known status |
| `--limit` | unset | `list` cap, must be a whole number |
| `--out` | `jobs.csv` | `export` target path |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Command finished |
| `1` | Bad flag, unknown status or missing argument |
| `2` | `set` could not find the job |

## Sample run

```text
$ node --experimental-strip-types src/cli.ts add img/hero.png --store q.json
queued 4f2c1a9b7e img/hero.png
$ node --experimental-strip-types src/cli.ts summary --store q.json
pending 1
running 0
done    0
failed  0
```

The store is plain JSON shaped as `{ "version": 1, "jobs": [...] }`. Writes go
to a temporary file first and are renamed into place, so an interrupted run
leaves the previous queue intact.

## Tests

```sh
node --experimental-strip-types --test tests/
```
