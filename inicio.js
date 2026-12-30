// Liga tudo: desenha a tela e encaminha cliques e formulários. Este arquivo é igual nos dois sites.
const Tela = { html: '' };
const estadoBanco = () => `<div class="w" style="padding-block:60px"><div class="vz"><h2>${Banco.estado === 'fora' ? 'Não consegui abrir os dados' : 'Abrindo'}</h2>${Banco.estado === 'fora' ? `<p>${esc(Banco.erro)}</p><div class="row"><button class="b p" data-a="tentar">Tentar de novo</button><button class="b" data-a="sair">Sair</button></div>` : '<p>Leva alguns segundos.</p>'}</div></div>`;
pintar = () => {
  const app = $('#app'), html = TelaDoApp();
  // Se nada mudou, não mexe: trocar um campo enquanto a pessoa digita atrapalha o teclado do celular
  if (html !== Tela.html) desenhar(app, html);
  depoisDePintar();
};
const desenhar = (app, html) => {
  const a = document.activeElement, foco = app.contains(a) ? a.id : '', sel = foco && a.selectionStart;
  // Uma atualização que chega do servidor não pode apagar o que a pessoa está digitando
  const campos = [...app.querySelectorAll('input[id]')].map(e => [e.id, e.value, e.checked]), form = $('#erro')?.closest('form').dataset.f, erro = $('#erro')?.textContent;
  app.innerHTML = Tela.html = html;
  for (const [id, v, c] of campos) { const e = document.getElementById(id); if (e && app.contains(e)) { if (e.type === 'checkbox') e.checked = c; else e.value = v; } }
  if (erro && $('#erro')?.closest('form').dataset.f === form) $('#erro').textContent = erro;
  if (foco) { const e = document.getElementById(foco); e?.focus({ preventScroll: true }); if (sel != null) try { e.setSelectionRange(sel, sel); } catch {} }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACOES[b.dataset.a]?.(b.dataset, b); });
document.addEventListener('change', e => { const k = e.target.dataset?.c; if (k) TROCAS[k](e.target.dataset, e.target); });
document.addEventListener('input', e => { const k = e.target.dataset?.i; if (k) ESCRITAS[k](e.target); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, k = f.dataset.f, b = f.querySelector('.b.p'); if (!ENVIOS[k] || b?.disabled) return;
  const dados = new FormData(f), er = f.querySelector('.err'); if (er) er.textContent = ''; if (b) b.disabled = true;
  try { await ENVIOS[k](dados); } catch (x) { const alvo = f.isConnected && f.querySelector('.err'); if (alvo) alvo.textContent = motivo(x); else toast(motivo(x)); } finally { if (b) b.disabled = false; }
});
$('#dlg').addEventListener('cancel', e => { e.preventDefault(); fecharPorFora(); });
$('#dlg').addEventListener('click', e => { if (e.target === e.currentTarget && ['receita', 'certeza', 'instalar'].includes(Janela.nome)) fechar(); });
// O botão Voltar do Android fecha a janela sem passar pelo nosso código
$('#dlg').addEventListener('close', () => { if (!$('#dlg').open && Janela.nome) fechar(); });
const fecharPorFora = () => Janela.nome === 'aviso' ? ACOES.entendi({ id: Janela.arg.id }) : fechar();
ACOES.tentar = () => comecar();
// Vira o dia com o app aberto: os avisos mudam sozinhos
let diaAtual = hoje(); setInterval(() => { if (hoje() !== diaAtual) { diaAtual = hoje(); pintar(); } }, 60000);
pintar(); comecar();
