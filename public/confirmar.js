// Confirmação no visual do app, no lugar do window.confirm (que abre a janela cinza do sistema).
// O texto até o primeiro "?" vira o título; o resto vira a explicação embaixo, em letra menor.
let dialogo;

export function confirmar(texto, { confirmar: rotulo = 'Confirmar', cancelar = 'Voltar', perigo = false } = {}) {
  if (!dialogo) {
    dialogo = document.createElement('dialog');
    dialogo.className = 'aposta-dialogo confirmar-dialogo';
    dialogo.setAttribute('aria-labelledby', 'confirmar-titulo');
    dialogo.setAttribute('aria-describedby', 'confirmar-detalhe');
    dialogo.innerHTML = '<form method="dialog"><p class="confirmar-texto" id="confirmar-titulo"></p>'
      + '<p class="confirmar-detalhe" id="confirmar-detalhe"></p><div class="aposta-form-botoes">'
      + '<button type="submit" value="nao" class="btn-secondary"></button><button type="submit" value="sim"></button></div></form>';
    // Clicar fora (no fundo escurecido) é o mesmo que voltar.
    dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close('nao'); });
    document.body.append(dialogo);
  }
  const [nao, sim] = dialogo.querySelectorAll('button');
  const frase = String(texto || '').trim();
  const fim = frase.indexOf('?');
  const detalhe = fim >= 0 ? frase.slice(fim + 1).trim() : '';
  dialogo.querySelector('.confirmar-texto').textContent = fim >= 0 ? frase.slice(0, fim + 1) : frase;
  const p = dialogo.querySelector('.confirmar-detalhe');
  p.textContent = detalhe;
  p.hidden = !detalhe;
  nao.textContent = cancelar;
  sim.textContent = rotulo;
  sim.className = perigo ? 'btn-primary btn-danger' : 'btn-primary';
  dialogo.returnValue = 'nao';
  dialogo.showModal();
  // Em ação perigosa o foco começa no Voltar: um Enter sem querer não apaga nada.
  (perigo ? nao : sim).focus();
  return new Promise(resolve => dialogo.addEventListener('close', () => resolve(dialogo.returnValue === 'sim'), { once: true }));
}
