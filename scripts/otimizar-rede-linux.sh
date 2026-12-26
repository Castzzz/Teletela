#!/usr/bin/env bash
# Otimização opcional de baixa latência no Linux para o "Passar o controle" do Teletela:
# - Ativa TCP BBR + fq_codel (anti-bufferbloat para manter o ping estável durante stream de vídeo)
# - Cria regra ananicy-cpp (se instalado) dando prioridade ao binário auxiliar teletela-controle
# - Verifica disponibilidade de /dev/uinput e VA-API/NVENC
set -euo pipefail

echo "=== Diagnóstico Teletela Linux ==="
if [ -r /dev/uinput ] && [ -w /dev/uinput ]; then
  echo "[OK] /dev/uinput acessível (controle virtual Xbox 360 + teclado/mouse)"
else
  echo "[AVISO] Sem permissão em /dev/uinput. Para liberar:"
  echo "  echo 'KERNEL==\"uinput\", TAG+=\"uaccess\"' | sudo tee /etc/udev/rules.d/70-teletela-uinput.rules && sudo udevadm control --reload-rules && sudo udevadm trigger"
fi

if command -v nvidia-smi >/dev/null 2>&1; then
  echo "[INFO] GPU NVIDIA detectada: $(nvidia-smi --query-gpu=name,driver_version --format=csv,noheader | head -n1)"
fi
if command -v vainfo >/dev/null 2>&1; then
  echo "[INFO] VA-API: $(vainfo 2>&1 | grep 'Driver version' | head -n1 || echo 'indisponível')"
fi

if [ "${1:-}" = "--aplicar" ]; then
  echo ""
  echo "=== Aplicando tuning de rede (BBR + fq_codel) ==="
  sudo tee /etc/sysctl.d/99-teletela-lowlatency.conf >/dev/null <<'EOF'
net.core.default_qdisc = fq_codel
net.ipv4.tcp_congestion_control = bbr
EOF
  sudo sysctl --system >/dev/null
  echo "[OK] BBR + fq_codel aplicados."

  if [ -d /etc/ananicy.d ]; then
    sudo tee /etc/ananicy.d/99-teletela.rules >/dev/null <<'EOF'
{"name": "teletela-controle", "type": "LowLatency_RT"}
EOF
    echo "[OK] Regra ananicy-cpp criada em /etc/ananicy.d/99-teletela.rules"
  fi
else
  echo ""
  echo "Para aplicar BBR + fq_codel + prioridade ananicy-cpp, rode:"
  echo "  bash $0 --aplicar"
fi
