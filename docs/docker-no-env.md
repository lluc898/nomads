# Docker builds and environment files

The root `.dockerignore` and the mobile Dockerfile-specific ignore exclude `.env` and `.env.*` at every depth while allowing `.env.example` files. `deploy/` is excluded from Docker contexts; Compose reads `deploy/compose.yml` on the host, and `scripts/deploy.sh` still passes the host's `deploy/.env` to Compose with `--env-file`.

The web `migrator` stage copies only `packages/database` and `packages/shared` on top of the installed workspace dependencies. Those files include the Drizzle configuration, migrations, and seed inputs used by the existing database command. `deploy/compose.yml` still runs `pnpm --filter @viajeroshub/database db:deploy`; migration and seed behavior are unchanged.

Run `bash scripts/check-docker-no-env.sh` to reproduce the old leak in an isolated fake context, check the updated ignore rules and `.env.example` exceptions, then build and inspect the migrator from a disposable copy of tracked repository files. The script uses a unique temporary BuildKit builder and `nomads-test-migrator:issue54` image tag, refuses to overwrite a pre-existing tag, and removes only resources it created. GitHub Actions runs this check in the `docker-no-env` job.
