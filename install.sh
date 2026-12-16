#!/usr/bin/env bash
# One-shot local setup for the ZIDIO dashboard (Linux / macOS).
#
#   bash install.sh                 install deps, start local Supabase, write frontend/.env.local
#   bash install.sh --skip-supabase install deps and write frontend/.env.local only
#
# Needs: Node 20+, npm, and Docker (for the Supabase CLI). If your user cannot use
# Docker yet, the script fixes that itself with sudo (it asks for your password).
# Safe to run again: it reuses a running Supabase stack and never overwrites an
# existing frontend/.env.local.
# Refuse to be sourced (`source install.sh` / `. install.sh`): `set -e`, `exit`
# and `exec` below would then close the user's own terminal.
if (return 0 2>/dev/null); then
  echo "Run this script with:  bash install.sh   (not source / . / copy-paste)" >&2
  return 1
fi
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKIP_SUPABASE=false
for arg in "$@"; do
  case "$arg" in
    --skip-supabase) SKIP_SUPABASE=true ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[32m✓ %s\033[0m\n' "$*"; }
fail() { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- prerequisites
step "Checking prerequisites"
command -v node >/dev/null || fail "Node.js is not installed. Install Node 20 or newer: https://nodejs.org"
command -v npm  >/dev/null || fail "npm is not installed (it ships with Node.js)."
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || fail "Node $(node -v) is too old. Install Node 20 or newer."
ok "Node $(node -v), npm $(npm -v)"

# Makes Docker usable by this user, asking for the sudo password if needed:
# starts the Docker service, creates the "docker" group if it is missing, adds
# the user to it, then reruns this script with that group active, so no logout
# is needed for this run. Later terminals get the group after a logout or reboot.
ensure_docker() {
  docker info >/dev/null 2>&1 && return 0

  local me; me="${USER:-$(id -un)}"
  local restart=false

  if command -v systemctl >/dev/null && ! systemctl is-active --quiet docker; then
    step "Starting the Docker service (sudo)"
    sudo systemctl enable --now docker
    docker info >/dev/null 2>&1 && return 0
  fi

  if ! getent group docker >/dev/null; then
    step "Creating the docker group (sudo)"
    sudo groupadd docker
    restart=true
  fi

  if ! id -nG "$me" | tr ' ' '\n' | grep -qx docker; then
    step "Adding $me to the docker group (sudo)"
    sudo usermod -aG docker "$me"
  fi

  # A group created just now is only applied to the socket when Docker restarts.
  if [ "$restart" = true ] && command -v systemctl >/dev/null; then
    sudo systemctl restart docker
  fi

  if [ "${ZIDIO_DOCKER_REEXEC:-}" = 1 ]; then
    fail "Docker still refuses access. Reboot, check that \`groups\` lists docker, then run: bash install.sh"
  fi

  step "Rerunning with the docker group active (no logout needed for this run)"
  if command -v sg >/dev/null; then
    exec sg docker -c "ZIDIO_DOCKER_REEXEC=1 bash $(printf '%q ' "$0" "$@")"
  fi
  exec sudo -u "$me" -g docker env PATH="$PATH" HOME="$HOME" ZIDIO_DOCKER_REEXEC=1 bash "$0" "$@"
}

if [ "$SKIP_SUPABASE" = false ]; then
  command -v docker >/dev/null || fail "Docker is not installed. Install Docker, or rerun with --skip-supabase."
  ensure_docker "$@"
  ok "Docker is reachable"
fi

# ---------------------------------------------------------------- dependencies
install_deps() {
  local dir="$1"
  step "Installing dependencies in $dir/"
  if [ -f "$ROOT/$dir/package-lock.json" ]; then
    (cd "$ROOT/$dir" && npm ci)
  else
    (cd "$ROOT/$dir" && npm install)
  fi
  ok "$dir dependencies installed"
}
install_deps backend
install_deps frontend

# ---------------------------------------------------------------- supabase
# Standard keys of every local Supabase CLI stack. Used only if `supabase status`
# does not print them. They are not secrets and only work against 127.0.0.1.
API_URL="http://127.0.0.1:54321"
ANON_KEY="sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH"
SERVICE_KEY=""

read_status_value() {
  # $1 = status output, remaining args = variable names to try in order
  local status="$1"; shift
  local name value
  for name in "$@"; do
    value="$(printf '%s\n' "$status" | sed -n "s/^${name}=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p" | head -n1)"
    if [ -n "$value" ]; then printf '%s' "$value"; return 0; fi
  done
  return 1
}

if [ "$SKIP_SUPABASE" = false ]; then
  cd "$ROOT/backend"
  if npx --yes supabase status >/dev/null 2>&1; then
    step "Local Supabase is already running (reusing it)"
  else
    step "Starting local Supabase (first run downloads Docker images and can take several minutes)"
    npx --yes supabase start
  fi

  STATUS="$(npx --yes supabase status -o env 2>/dev/null || true)"
  API_URL="$(read_status_value "$STATUS" API_URL || echo "$API_URL")"
  ANON_KEY="$(read_status_value "$STATUS" PUBLISHABLE_KEY ANON_KEY || echo "$ANON_KEY")"
  SERVICE_KEY="$(read_status_value "$STATUS" SECRET_KEY SERVICE_ROLE_KEY || true)"

  if [ -z "$SERVICE_KEY" ]; then
   printf '\033[31mError: Supabase Secret Key not found. Check local Supabase status.\033[0m\n' >&2
   exit 1
  fi
  ok "Supabase API at $API_URL"

  step "Uploading sample files to Storage"
  if SUPABASE_URL="$API_URL" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_KEY" npm run --silent db:seed-storage; then
    ok "Storage seeded"
  else
    printf '\033[33m! Storage seed failed. The app still works; only the sample attachments are missing.\n  Retry later in backend/:  SUPABASE_URL=%s SUPABASE_SERVICE_ROLE_KEY=<secret key> npm run db:seed-storage\033[0m\n' "$API_URL" >&2
  fi
  cd "$ROOT"
fi

# ---------------------------------------------------------------- frontend env
ENV_FILE="$ROOT/frontend/.env.local"
step "Writing frontend/.env.local"
if [ -f "$ENV_FILE" ]; then
  ok "frontend/.env.local already exists, left unchanged"
else
  # Only the public (anon/publishable) key goes to the frontend, never the secret key.
  cat > "$ENV_FILE" <<EOF
VITE_SUPABASE_URL=$API_URL
VITE_SUPABASE_ANON_KEY=$ANON_KEY
EOF
  ok "Created frontend/.env.local"
fi

# ---------------------------------------------------------------- done
step "Done"
cat <<EOF
Start the app:
  cd frontend
  npm run dev
Then open http://localhost:5173

Stop the database when you are finished:
  cd backend && npx supabase stop
EOF
