#!/bin/sh
# Compila o teletela-controle (passar o controle no Linux via /dev/uinput) em Rust.
# Sem dependências externas: precisa apenas de cargo/rustc.
set -e
cd "$(dirname "$0")"
mkdir -p ../../electron/bin
cargo build --release
cp target/release/teletela-controle ../../electron/bin/teletela-controle
chmod +x ../../electron/bin/teletela-controle
echo "ok: electron/bin/teletela-controle"
