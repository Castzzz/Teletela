# Onde está a sala da nuvem. Os scripts deploy/backup/restore leem daqui.
# O endereço da VM fica em deploy/oracle/local.sh (fora do git, repositório público):
#   VM="${VM:-ubuntu@1.2.3.4}"
# Dá pra sobrescrever na hora: VM=ubuntu@1.2.3.4 SSH_KEY=~/.ssh/outra_chave npm run deploy:oracle
_local="$(dirname "${BASH_SOURCE[0]}")/local.sh"
[ -f "$_local" ] && source "$_local"
VM="${VM:?defina VM em deploy/oracle/local.sh, ex: VM=ubuntu@1.2.3.4}"
DOMAIN="${DOMAIN:-colheitafartus.duckdns.org}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/oracle_telinha_ampere}"
