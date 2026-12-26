#!/bin/sh
# Compila o teletela-controle (passar o controle no Linux via /dev/uinput) em Rust.
# Sem dependências externas: só cargo/rustc (Arch: sudo pacman -S rust).
set -e
cd "$(dirname "$0")"
saida=../../electron/bin/teletela-controle
if ! command -v cargo >/dev/null 2>&1; then
  # Sem Rust o lançamento sai do mesmo jeito; só o Linux fica sem emprestar o PC (o app avisa quem pedir).
  rm -f "$saida" # um binário velho poderia não combinar com este código
  echo "AVISO: sem cargo, esta versão sai SEM emprestar o PC no Linux." >&2
  exit 0
fi
mkdir -p ../../electron/bin
cargo build --release --locked
cp target/release/teletela-controle "$saida"
chmod +x "$saida"
echo "ok: electron/bin/teletela-controle"
