#!/usr/bin/env bash
# ULTIMATE-MD · arranque con reinicio controlado.
# El bot sale con código 75 cuando #restart, #update o un error fatal piden
# reiniciar. Este script solo vuelve a iniciar en ese caso.
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

info() { printf '\033[1;36m▸ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m⚠ %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

if ! command -v node >/dev/null 2>&1; then
  fail "Node.js no está instalado. Ejecuta: bash install.sh --auto-deps"
fi
if [ ! -f src/main.js ]; then
  fail "No se encontró src/main.js. Ejecuta este script desde la raíz del proyecto."
fi
if [ ! -f .env ]; then
  warn "No existe .env. Copia .env.example a .env y ejecuta npm run setup."
fi

for dir in database session temp logs backups; do
  mkdir -p "$dir"
done

RESTART_DELAY="${RESTART_DELAY:-2}"

# Ctrl-C y SIGTERM cierran el bot sin reiniciarlo.
trap 'exit 0' INT TERM

while true; do
  info "Iniciando ULTIMATE-MD..."
  node src/main.js
  code=$?

  if [ "$code" -eq 75 ]; then
    warn "Reinicio solicitado. Esperando ${RESTART_DELAY}s..."
    sleep "$RESTART_DELAY"
    continue
  fi

  if [ "$code" -eq 0 ] || [ "$code" -eq 130 ] || [ "$code" -eq 143 ]; then
    info "Bot detenido."
    exit 0
  fi

  fail "El bot terminó con código ${code}. Revisa logs/ultimate.log."
done
