// Põe o app na tela inicial do celular. Este arquivo é igual nos dois sites.
const Inst = { convite: null, reg: null };
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const jaEhApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const podeInstalar = () => !jaEhApp() && (!!Inst.convite || matchMedia('(pointer: coarse)').matches);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); Inst.convite = e; pintar(); });
addEventListener('appinstalled', () => { Inst.convite = null; pintar(); });
JANELAS.instalar = () => `<div class="dg">${topoJanela('Instalar no celular')}<p>O app fica com um ícone na tela inicial e abre em tela cheia.</p><ol class="passos">${(IOS ? ['Abra esta página no <b>Safari</b>.', 'Toque em <b>Compartilhar</b>, o quadrado com a seta para cima.', 'Escolha <b>Adicionar à Tela de Início</b>.', 'Toque em <b>Adicionar</b> e abra o app pelo ícone novo.'] : ['Abra esta página no <b>Chrome</b>.', 'Toque nos <b>três pontinhos</b>, no alto da tela.', 'Escolha <b>Adicionar à tela inicial</b> ou <b>Instalar app</b>.', 'Confirme em <b>Instalar</b>.']).map(x => `<li>${x}</li>`).join('')}</ol><button class="b p" data-a="fechar">Entendi</button></div>`;
ACOES.instalar = async () => { if (!Inst.convite) return abrir('instalar'); const c = Inst.convite; Inst.convite = null; c.prompt(); await c.userChoice; pintar(); };
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => { Inst.reg = r; pintar(); }, () => {}));
