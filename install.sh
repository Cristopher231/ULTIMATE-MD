#!/usr/bin/env bash
# ULTIMATE-MD · instalador para Termux, Linux y macOS.
# Uso:
#   bash install.sh                 Solo instala dependencias npm y prepara .env.
#   bash install.sh --auto-deps     Intenta instalar Node, ffmpeg, git y yt-dlp.
#   bash install.sh --skip-check    Omite npm run check al final.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

AUTO_DEPS=0
SKIP_CHECK=0

for arg in "$@"; do
  case "$arg" in
    --auto-deps) AUTO_DEPS=1 ;;
    --skip-check) SKIP_CHECK=1 ;;
    -h|--help)
      cat <<'HELP'
ULTIMATE-MD · instalador

  bash install.sh                Instala dependencias npm y crea .env si falta.
  bash install.sh --auto-deps    Instala primero Node, ffmpeg, git y yt-dlp.
  bash install.sh --skip-check   No ejecuta npm run check al final.

Requisitos: Node.js >= 22.13.0, npm, git. Recomendados: ffmpeg y yt-dlp.
HELP
      exit 0
      ;;
    *)
      echo "Opción desconocida: $arg (usa --help)" >&2
      exit 2
      ;;
  esac
done

info() { printf '\033[1;36m▸ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m⚠ %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

TERMUX=0
case "${PREFIX:-}" in
  *com.termux*) TERMUX=1 ;;
esac

run_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    return 1
  fi
}

missing=""
for cmd in node npm git ffmpeg yt-dlp; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    missing="$missing $cmd"
  fi
done

if [ -n "$missing" ]; then
  warn "Faltan herramientas del sistema:${missing}"
  if [ "$AUTO_DEPS" -eq 1 ]; then
    if [ "$TERMUX" -eq 1 ]; then
      info "Instalando paquetes de Termux..."
      pkg install -y nodejs-lts ffmpeg python git || warn "pkg no pudo instalar todo."
    elif command -v apt-get >/dev/null 2>&1; then
      info "Instalando paquetes con apt..."
      run_root apt-get update || warn "No se pudo actualizar apt."
      run_root apt-get install -y nodejs npm ffmpeg python3 python3-pip git || warn "apt no pudo instalar todo."
    elif command -v dnf >/dev/null 2>&1; then
      info "Instalando paquetes con dnf..."
      run_root dnf install -y nodejs npm ffmpeg python3 python3-pip git || warn "dnf no pudo instalar todo."
    elif command -v pacman >/dev/null 2>&1; then
      info "Instalando paquetes con pacman..."
      run_root pacman -Sy --noconfirm nodejs npm ffmpeg python python-pip git || warn "pacman no pudo instalar todo."
    else
      warn "No reconozco el gestor de paquetes. Instala manualmente Node.js >= 22.13, ffmpeg, git y yt-dlp."
    fi

    if ! command -v yt-dlp >/dev/null 2>&1; then
      if command -v python3 >/dev/null 2>&1; then
        info "Instalando yt-dlp con pip..."
        python3 -m pip install --user -U yt-dlp || warn "pip no pudo instalar yt-dlp. Instálalo con el gestor de tu sistema."
      elif command -v pip >/dev/null 2>&1; then
        pip install --user -U yt-dlp || warn "pip no pudo instalar yt-dlp."
      fi
    fi
  else
    cat <<'DEPS'

Instala las dependencias del sistema y vuelve a ejecutar este script:

  Termux:
    pkg update
    pkg install nodejs-lts ffmpeg python git
    pip install -U yt-dlp

  Debian/Ubuntu:
    sudo apt update
    sudo apt install nodejs npm ffmpeg python3 python3-pip git
    python3 -m pip install --user -U yt-dlp

  macOS (Homebrew):
    brew install node ffmpeg git yt-dlp

También puedes ejecutar: bash install.sh --auto-deps
DEPS
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  fail "Node.js no está instalado. Se requiere Node.js >= 22.13.0."
fi
if ! command -v npm >/dev/null 2>&1; then
  fail "npm no está instalado."
fi

if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); const ok = major === 22 ? minor >= 13 : major === 23 ? minor >= 4 : major > 23; process.exit(ok ? 0 : 1);'; then
  fail "Node.js $(node -v) no es compatible. Usa Node.js >= 22.13.0 (o 24 LTS): nodejs-lts en Termux, nvm o NodeSource."
fi

info "Node.js $(node -v) detectado."
info "Instalando dependencias de npm..."
if [ -f package-lock.json ]; then
  if ! npm ci --no-audit --no-fund; then
    warn "npm ci falló; usando npm install."
    npm install --no-audit --no-fund
  fi
else
  npm install --no-audit --no-fund
fi

for dir in database session temp logs backups; do
  mkdir -p "$dir"
  if [ ! -f "$dir/.gitkeep" ]; then
    : > "$dir/.gitkeep"
  fi
done

if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env 2>/dev/null || true
  warn "Se creó .env desde .env.example. Configura OWNER_NUMBER antes de iniciar."
else
  info ".env ya existe; no se modificó."
fi

if command -v ffmpeg >/dev/null 2>&1; then
  info "ffmpeg disponible."
else
  warn "ffmpeg no está instalado: stickers y edición de multimedia no funcionarán."
fi
if command -v yt-dlp >/dev/null 2>&1; then
  info "yt-dlp disponible."
else
  warn "yt-dlp no está instalado: las descargas de plataformas no funcionarán."
fi

if [ "$SKIP_CHECK" -eq 0 ]; then
  info "Ejecutando comprobaciones del proyecto..."
  npm run check
fi

cat <<'NEXT'

✅ Instalación completada.

Siguientes pasos:
  1. Configura tus datos:      npm run setup
     o edita manualmente:      nano .env
  2. Inicia el bot:            bash start.sh
  3. Vincula WhatsApp con el QR o el código de pareo que aparecerá.

Nunca subas .env, session/ ni database/*.db a GitHub.
NEXT
