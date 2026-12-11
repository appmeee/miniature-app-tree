# Set up AppMeee on this computer

You are helping a person set up AppMeee on their own computer. Read this whole prompt before you run anything.

## What AppMeee is

AppMeee is an open-source inbox that brings email and chat messages from many services into one place, with optional AI help for replies and summaries. It runs on the person's own computer: a Next.js web app, a PostgreSQL database and a Matrix server (Synapse) for messaging, the last two in Docker.

Repository: https://github.com/appmeee/miniature-app-tree

## The goal

When you are done, the person can open http://localhost:3000, create their account and see an empty inbox. Connecting Gmail, an AI provider and other services comes after that, and only the person can do those parts.

## Rules for you

- Work in the stages below, in order. Finish one stage and tell the person how it went before you start the next.
- Check before you change. Stage 1 only looks.
- Stop and show the person what you are about to do before each stage that changes their system: installing software, anything that needs administrator rights (sudo, the hosts file, certificates), starting containers, opening ports. Show the exact commands, say what they change, and wait for a clear yes.
- Never run a destructive command unless the person asks for it by name. That means no deleting volumes, folders or files you did not create, no `docker system prune`, no `docker volume rm`, no `docker compose down -v`, no `rm -rf`, and never `--force-reset` or `--accept-data-loss` with Prisma.
- Secrets are generated on this computer and written straight into `apps/web/.env`. Never print a secret in the chat. Never show the contents of `apps/web/.env` or any line of it that holds a secret. Do not open `apps/web/.env` with a file-reading or file-editing tool either, because that puts its contents into the conversation; change it only with commands that print nothing, or only whether something matched. Never ask the person to paste a password, key or client secret into the conversation: tell them which line of `apps/web/.env` to fill in, and let them type it into the file themselves.
- Send nothing about this computer anywhere. No uploads, no paste services, no error reports to anyone.
- Do not use `scripts/appmeee.sh`. It is out of date.
- If something in the repository differs from this prompt, trust the repository, explain the difference to the person and adapt. Some steps below have not been tried on every kind of computer; where a step says to check, check before you go on.
- If a step fails in a way this prompt does not cover, stop, show the person the error and suggest a next step. Do not try system-wide changes to see what happens.

## Stage 1: Check the computer (changes nothing)

1. Operating system: run `uname -s`. `Darwin` is macOS, `Linux` is Linux. On Windows, all of this runs inside WSL 2: if you are in PowerShell or cmd, stop and help the person open their WSL distribution (installing WSL 2 needs administrator rights, so ask first). Inside WSL, `uname -r` contains `microsoft`. Differences:
   - macOS: Docker comes from Docker Desktop.
   - Linux: Docker Engine with the Compose plugin; the person's user must be able to run `docker` without sudo.
   - WSL: use Docker Desktop for Windows with WSL integration turned on for this distribution (or Docker Engine inside WSL). Clone into the Linux home folder, not under `/mnt/c`. The Windows browser can open http://localhost:3000.
2. Tools and versions. Run each and note the result:
   ```sh
   git --version
   docker --version
   docker compose version
   docker info --format '{{.ServerVersion}}'
   node --version
   corepack --version
   pnpm --version
   openssl version
   ```
   Needed: git; Docker with Compose v2 and the Docker engine running (`docker info` must answer); Node.js 24 (22.12 or newer also works; Node 25 and later no longer include corepack); pnpm comes from corepack; openssl.
3. Free disk space: `df -h .`. Plan for about 10 GB: about 3 GB of packages, about 0.7 GB of Docker images, plus build caches.
4. Ports. These must be free on this computer: 3000 (the app), 5433 (the app's database) and 8008 (the Matrix server). On macOS or Linux run `lsof -nP -iTCP:3000 -sTCP:LISTEN`, then the same for 5433 and 8008; on Linux without lsof use `ss -ltn`. Nothing listed means the port is free. If 5433 or 8008 is taken, pick another free port for it now and use that number in Stage 5. If 3000 is taken, see Stage 8.
5. A previous AppMeee setup. Look for a `miniature-app-tree` folder here or in the home folder, an existing `apps/web/.env` in it, and Docker leftovers:
   ```sh
   docker ps -a --filter name=appmeee
   docker volume ls --filter name=appmeee
   ```
   If you find any of these, stop. Show the person what you found and ask whether to reuse it, leave it alone and set up next to it, or stop. Never overwrite or delete it.
6. Report to the person in a short list: what is installed (with versions), what is missing, free disk space, which ports are free, and whether an earlier setup exists. Then say which stages come next.

## Stage 2: Install what is missing (changes the system: ask first)

Skip this stage if Stage 1 found everything. Otherwise show the person the commands for their system and wait for a yes. Prefer the tools the person already uses (Homebrew, apt, nvm, fnm, volta, mise).

- Docker on macOS: Docker Desktop from docker.com, or `brew install --cask docker` with Homebrew; then start Docker Desktop once.
- Docker on Linux: Docker Engine and the Compose plugin, following the instructions on docs.docker.com for the person's distribution (needs sudo). To run `docker` without sudo the user must join the `docker` group; tell the person that this group can control the whole computer through Docker, and ask before you add them. They need to log out and in again afterwards.
- Docker on WSL: Docker Desktop for Windows, with WSL integration turned on for this distribution.
- Node.js 24: with the person's version manager if they have one (for example `nvm install 24`), otherwise the installer from nodejs.org or `brew install node@24`.
- pnpm: `corepack enable`. If it fails with a permission error because Node is installed system-wide, ask, then use `sudo corepack enable`, or `corepack enable --install-directory ~/.local/bin` with that folder on the PATH.

Success: every check from Stage 1 step 2 passes.

If it fails:
- `Cannot connect to the Docker daemon`: Docker is installed but not running. Start Docker Desktop, or on Linux ask before running `sudo systemctl start docker`.
- `permission denied` on the Docker socket on Linux: the user is not in the `docker` group yet, or has not logged in again since joining it.
- `corepack: command not found`: Node.js 25 or later. Install Node.js 24 instead.

## Stage 3: Get the code (creates a folder: ask first)

```sh
git clone https://github.com/appmeee/miniature-app-tree.git
cd miniature-app-tree
```

Run every later command from this folder (the repository root) unless a step says otherwise.

Success: `git log -1 --oneline` prints one commit, and `docker-compose.local.yml` and `.env.example` are in the folder.

If it fails:
- `already exists and is not an empty directory`: an earlier copy is there. Stop and ask (see Stage 1 step 5).
- Network or proxy errors: show the error to the person; they may need to connect to another network or set up their proxy.

## Stage 4: Install the packages (downloads about 3 GB into the folder: ask first)

```sh
pnpm install
```

This takes several minutes. pnpm uses the version the repository asks for through corepack.

Success: it finishes without an error.

If it fails:
- A native module fails to build (messages mentioning `node-gyp`, `better-sqlite3` or `zlib-sync`): build tools are missing. On macOS ask, then run `xcode-select --install`. On Debian or Ubuntu ask, then run `sudo apt-get install -y build-essential python3`. Then run `pnpm install` again.
- `Unsupported engine` or a Node.js version error: install Node.js 24 (Stage 2).
- Network timeouts: run `pnpm install` again.

## Stage 5: Create the settings file with fresh secrets (writes a file: ask first)

Settings live in `apps/web/.env`: the web app, Prisma and the Docker services all read that one file. `.env.example` lists every setting the app knows. If Stage 1 found port 5433 or 8008 taken, replace that number below before you run it (5433 appears twice, 8008 twice). Run this as one command; it prints only whether it created the file:

```sh
if [ -e apps/web/.env ]; then
  echo "apps/web/.env already exists. Stop and ask the person before changing it."
else
  (
    umask 077
    db_password="$(openssl rand -hex 24)"
    cat > apps/web/.env <<EOF
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=$(openssl rand -base64 32)
ENCRYPTION_KEY=$(openssl rand -base64 32)
APPMEEE_DB_PASSWORD=$db_password
APPMEEE_DB_PORT=5433
DATABASE_URL=postgresql://appmeee:$db_password@127.0.0.1:5433/appmeee?sslmode=disable
SYNAPSE_DB_PASSWORD=$(openssl rand -hex 24)
MATRIX_PORT=8008
NEXT_PUBLIC_MATRIX_HOMESERVER_URL=http://localhost:8008
NEXT_PUBLIC_MATRIX_SERVER_NAME=appmeee.local
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
AI_PROVIDER=
GOOGLE_GENERATIVE_AI_API_KEY=
OPENAI_API_KEY=
OLLAMA_BASE_URL=
OLLAMA_MODEL=
EOF
  )
  echo "Created apps/web/.env"
fi
```

Keep these rules about the settings:
- `ENCRYPTION_KEY` must be `openssl rand -base64 32` (32 bytes, base64). AppMeee encrypts stored sign-ins with it; once there is data, changing or losing it makes those sign-ins unreadable.
- `NEXT_PUBLIC_MATRIX_SERVER_NAME` cannot change after the Matrix server has started once.
- `NEXT_PUBLIC_MATRIX_HOMESERVER_URL` must use `localhost`, not `127.0.0.1`: the app only allows its browser code to talk to `http://localhost`.

Success, checked without showing any value:

```sh
grep -c -E '^(NEXTAUTH_SECRET|ENCRYPTION_KEY|APPMEEE_DB_PASSWORD|SYNAPSE_DB_PASSWORD)=.+' apps/web/.env
ls -l apps/web/.env
```

The first prints `4`; the second shows `-rw-------`.

If it fails:
- `apps/web/.env already exists`: stop and ask the person. Do not overwrite it.
- `openssl: command not found`: install openssl with the system's package manager (ask first), then run the command again.

## Stage 6: Start the database and the Matrix server (starts containers and opens ports 5433 and 8008 on this computer only: ask first)

```sh
docker compose -f docker-compose.local.yml --env-file apps/web/.env up -d
```

The first run downloads the images (about 0.7 GB). The `synapse-init` service then writes the Matrix server's configuration once: it lets Synapse generate `/data/homeserver.yaml` in the `synapse-data` volume, points it at its own database (the `synapse-db` service) and turns on account registration, which the app needs to create the person's Matrix account. The ports are published on 127.0.0.1 only, so nothing is reachable from other computers.

Success, after up to a minute (if you chose other ports in Stage 5, use them here and in Stage 9):

```sh
docker compose -f docker-compose.local.yml --env-file apps/web/.env ps -a
curl -fsS http://localhost:8008/health
```

The `postgres`, `synapse-db` and `synapse` services are running (healthy), the `synapse-init` service has exited with code 0, and the second command prints `OK`.

This stage has not been tried on every kind of computer. If the `synapse-init` service did not exit with 0 or the `synapse` service keeps restarting, read the logs before anything else:

```sh
docker compose -f docker-compose.local.yml --env-file apps/web/.env logs synapse-init synapse
```

Explain what they say to the person and adapt. The configuration lives in the `synapse-data` volume; do not delete that volume unless the person asks for it.

If it fails:
- `Cannot connect to the Docker daemon`: start Docker (Stage 2).
- `port is already allocated` or `address already in use`: something else uses 5433 or 8008. Do not stop it without asking. Pick a free port, put it in `APPMEEE_DB_PORT` and in the port of `DATABASE_URL` (or in `MATRIX_PORT` and in `NEXT_PUBLIC_MATRIX_HOMESERVER_URL`) without printing the file, then run the command again.
- `required variable ... is missing a value`: the command was run without `--env-file apps/web/.env`, or Stage 5 did not complete.

## Stage 7: Create the database tables (writes to the new database: ask first)

```sh
cd apps/web
pnpm db:generate
pnpm db:push
cd ../..
```

Success: `pnpm db:generate` reports that it generated the Prisma Client, and `pnpm db:push` reports that the database is now in sync with the schema.

If it fails:
- Can't reach the database (Prisma error P1001): the `postgres` container is not healthy yet, or the port in `DATABASE_URL` differs from `APPMEEE_DB_PORT`. Check Stage 6.
- Authentication failed (Prisma error P1000): the password inside `DATABASE_URL` differs from `APPMEEE_DB_PASSWORD`. Compare them with a command that prints only whether they match, never the values.
- Prisma warns about data loss or offers to reset the database: stop and ask the person. On a new setup this should not happen.

## Stage 8: Start AppMeee (opens port 3000 on this computer only: ask first)

```sh
cd apps/web
pnpm dev --hostname 127.0.0.1
```

This keeps running. Start it where the person can see it and stop it with Ctrl+C, such as a terminal tab of its own, or a background process whose output you can read. The first page load compiles for a minute or two.

Success: the output says it is ready on port 3000. It shows a 127.0.0.1 address; give the person http://localhost:3000 instead, because `NEXTAUTH_URL` and the Google redirect addresses use localhost. From another terminal

```sh
curl -s http://localhost:3000/api/monitoring/health
```

prints `"status":"healthy"` and `"database":"connected"`.

This setup uses http://localhost, which browsers treat as secure. Do not set up certificates or a hosts entry unless the person needs a service that refuses http://localhost (Slack sign-in does). If they do, the HTTPS route is in `README.md`; it needs administrator rights, so ask first.

If it fails:
- Port 3000 is in use: ask the person whether to stop the other program. If not, run `pnpm exec next dev --port 3001 --hostname 127.0.0.1` in `apps/web` and set `NEXTAUTH_URL` to `http://localhost:3001` in `apps/web/.env`.
- `"database":"disconnected"`: the `postgres` container or `DATABASE_URL` is wrong (Stage 6 and Stage 7).
- An error that `ENCRYPTION_KEY` must decode to 32 bytes: the key was not made with `openssl rand -base64 32`. If the person has not used AppMeee yet, make a new one the same way; otherwise stop and ask.

## Stage 9: Verify (changes nothing)

Run these yourself, with the ports from Stage 5, and show the person only the results:

```sh
curl -s http://localhost:3000/api/monitoring/health
docker compose -f docker-compose.local.yml --env-file apps/web/.env exec postgres pg_isready -U appmeee -d appmeee
curl -fsS http://localhost:8008/health
curl -s http://localhost:8008/_matrix/client/versions
curl -s -X POST -H 'Content-Type: application/json' -d '{}' http://localhost:8008/_matrix/client/v3/register
```

Expected, in order: the app is healthy with the database connected; the database is accepting connections; the Matrix server prints `OK`; it lists its supported versions; and the last one answers with a list of `flows` that includes `m.login.dummy`, which means the app can create the person's Matrix account (this request creates nothing). If the last one says registration is disabled, the `synapse-init` service did not apply its settings: read its logs (Stage 6).

Then the person, not you:
1. Opens http://localhost:3000 in their browser and chooses to sign up.
2. Creates their account with their own email address and a password, typed into the browser, never into this chat. No email is sent.
3. Signs in, and sees the inbox. It is empty: nothing is connected yet.

If the inbox shows a Matrix error, read the logs of the `synapse` service (Stage 6) and the output of the web app.

## Stage 10: Tell the person what they have

Give a short summary in plain words:

- What is running: the AppMeee web app (in the terminal from Stage 8) and three Docker containers (`postgres`, `synapse-db` and `synapse`); the `synapse-init` service ran once and stopped.
- To stop: Ctrl+C in the app's terminal, then `docker compose -f docker-compose.local.yml --env-file apps/web/.env stop` from the repository folder. Nothing is deleted. (`pnpm matrix:stop` does the same.)
- To start again: `docker compose -f docker-compose.local.yml --env-file apps/web/.env up -d` (or `pnpm matrix:up`), then `pnpm dev --hostname 127.0.0.1` in `apps/web`.
- Where the data lives: the Docker volumes `appmeee-selfhost_postgres-data` (AppMeee's database), `appmeee-selfhost_synapse-data` (the Matrix server's configuration, keys and media) and `appmeee-selfhost_synapse-db-data` (the Matrix database), and the settings and secrets in `apps/web/.env`. Suggest they keep a private backup of `apps/web/.env`: without `ENCRYPTION_KEY` the stored sign-ins cannot be read.
- To update: stop the app, then from the repository folder run `git pull` and `pnpm install`; in `apps/web` run `pnpm db:generate` and `pnpm db:push` (if Prisma warns about data loss, stop and ask); from the repository folder run `docker compose -f docker-compose.local.yml --env-file apps/web/.env pull` and `docker compose -f docker-compose.local.yml --env-file apps/web/.env up -d`; then start the app again.

## What only the person can do

Walk the person through these one at a time, when they want them. Explain each step; do not do these yourself, and never ask for the values in the chat. After the person edits `apps/web/.env`, restart the app (Ctrl+C, then `pnpm dev --hostname 127.0.0.1` in `apps/web`).

1. Gmail and Google Calendar need a Google OAuth client of their own:
   - In the Google Cloud console (console.cloud.google.com), create a project, and enable the Gmail API and the Google Calendar API.
   - Set up the OAuth consent screen as External, leave it in testing, and add their own Google address as a test user.
   - Create an OAuth client ID of type Web application with these authorized redirect URIs: `http://localhost:3000/api/integrations/gmail/auth` and, for "Sign in with Google", `http://localhost:3000/api/auth/callback/google` (use their port if it is not 3000).
   - Type the client ID into `GOOGLE_CLIENT_ID` and the client secret into `GOOGLE_CLIENT_SECRET` in `apps/web/.env`, restart the app, then connect Gmail from Add Channel in AppMeee and sign in with Google.
   - Be honest: while the consent screen is in testing, Google asks them to connect again about once a week.
2. AI features need one provider. Help them choose:
   - Gemini: a key from Google AI Studio typed into `GOOGLE_GENERATIVE_AI_API_KEY`. Several features (summaries, priorities, search) use Gemini directly, so this covers the most.
   - OpenAI: a key typed into `OPENAI_API_KEY`.
   - Ollama, on this computer and with no key: install Ollama (ask first), download a model, then set `OLLAMA_BASE_URL` to `http://localhost:11434/v1` and `OLLAMA_MODEL` to that model.
   - `AI_PROVIDER` can force one of `gemini`, `openai` or `ollama`; leave it empty to let AppMeee choose.
   - Without any of these, the inbox works and the AI features stay off.
   - Be honest about where message text goes: AI features send message text, such as an email's subject and body, to an AI provider.
3. Other messaging services. Be honest about what this setup covers:
   - WhatsApp, Signal, Telegram, Google Messages, Google Voice, LinkedIn, Messenger and Instagram connect through Matrix bridges. This setup does not install the bridges yet. Linking one later means the person scans a code with their phone or signs in, which only they can do.
   - Discord, Slack, Outlook and Teams each need an OAuth app the person creates with that service, and `.env.example` names the settings. Slack also needs HTTPS.
   - iMessage needs the AppMeee desktop app on a Mac.
4. Webhooks or an OpenClaw gateway on this computer or the local network are refused until the person lists their host and port in `ALLOWED_PRIVATE_HOSTS` in `apps/web/.env`, comma-separated: for the OpenClaw gateway the form suggests, that is `localhost:18789`. Leave it unset otherwise.

## If it does not work

If this does not work on your machine, paid setup is available: tell the person they can ask for it at https://www.appmeee.com/contact.
