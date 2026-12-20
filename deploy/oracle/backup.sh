#!/bin/bash
# Baixa uma cópia dos dados da sala da nuvem (canais, histórico dos canais de texto e
# imagens deles, soundboard, senha da sala) e dos segredos da VM (/etc/telinha: senha de
# admin, segredo do SFU, token do DuckDNS) pro SEU PC. Com isso dá pra recriar a sala
# igualzinha numa VM nova (docs/RECUPERAR-SERVIDOR.md). Roda no seu PC:
#
#   npm run backup
#
# Os backups ficam em ~/Teletela-backups (ou BACKUP_DIR) e só os 7 mais novos são mantidos.
# O deploy também faz um backup antes de mexer na VM.
# Variáveis: BACKUP_DIR, KEEP (VM e SSH_KEY vêm do config.sh).
set -euo pipefail

source "$(dirname "$0")/config.sh"
BACKUP_DIR="${BACKUP_DIR:-$HOME/Teletela-backups}"
KEEP="${KEEP:-7}"  # 7 (era 15): com os vídeos do Discord cada backup tem uns 3 GB
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes -o ConnectTimeout=30 "$VM")

# Tem segredos dentro: só você lê
umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
file="$BACKUP_DIR/teletela-dados-$(date +%Y-%m-%d_%H-%M-%S).tar.gz"
tmp="$file.parcial"

echo "== Baixando os dados da sala ($VM)"
# Mídias do chat da call ficam de fora: elas já somem a cada reinício do servidor
# No arquivo: data/ (dados da sala) e telinha/ (o /etc/telinha da VM)
# O servidor grava tudo via .tmp + rename, então a pasta muda durante a cópia sem deixar
# arquivo pela metade: o tar avisa com código 1 ("file changed as we read it"), que não é
# erro. Só o código 2 (erro de verdade) derruba o backup.
if ! "${SSH[@]}" 'sudo test -d /opt/telinha/data && { sudo tar --warning=no-file-changed -czf - --exclude=data/chat-images --exclude=data/chat-files -C /opt/telinha data -C /etc telinha; [ $? -le 1 ]; }' > "$tmp"; then
  rm -f "$tmp"
  echo "❌ Não deu pra baixar o backup." >&2
  exit 1
fi
mv "$tmp" "$file"
echo "   $(du -h "$file" | cut -f1)  $file"

# Fica só com os mais novos
ls -1t "$BACKUP_DIR"/teletela-dados-*.tar.gz 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm -f
echo "   $(ls -1 "$BACKUP_DIR"/teletela-dados-*.tar.gz | wc -l) backup(s) em $BACKUP_DIR"
