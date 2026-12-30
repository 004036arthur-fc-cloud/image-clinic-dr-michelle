// Conversa com o servidor (Supabase). Este arquivo é igual nos dois sites.
// Quem decide o que cada pessoa pode ver é o banco, não este arquivo.

const EH_CLINICA = CFG.app === 'clinica';
// No app da clínica a entrada vale só enquanto a janela está aberta: abriu de novo, pede a senha.
const sb = window.supabase.createClient(CFG.url, CFG.chave, { auth: { storageKey: 'ic-receitas-' + CFG.app, storage: EH_CLINICA ? window.sessionStorage : window.localStorage, detectSessionInUrl: false } });

const TABELAS = { pacientes: 'ic_pacientes', receitas: 'ic_receitas', consultas: 'ic_consultas', procedimentos: 'ic_procedimentos', noticias: 'ic_noticias' };
const S = { pacientes: [], receitas: [], consultas: [], procedimentos: [], noticias: [] };
const Banco = { estado: 'fechado', fila: new Map(), links: new Map(), faltam: new Set(), canal: null };
const achar = (col, id) => S[col].find(x => x.id === id);
const P = id => achar('pacientes', id);
let pintar = () => {}; // inicio.js coloca aqui a função que desenha a tela

const ok = async p => { const { data, error } = await p; if (error) throw error; return data; };
const rpc = (nome, args) => ok(sb.rpc(nome, args));
const semRede = e => /fetch|network|load failed|timeout/i.test(e?.message || '') || !navigator.onLine;
const motivo = e => {
  const m = String(e?.message || ''), c = String(e?.code || '');
  if (semRede(e)) return 'Sem internet. Confira a conexão e tente de novo.';
  if (/muitas_tentativas/.test(m)) return 'Muitas tentativas. Espere 1 hora e tente de novo.';
  if (/rate|too many|security purposes/i.test(m + c) || e?.status === 429) return 'Muitos pedidos seguidos. Espere 1 minuto e tente de novo.';
  if (/not authorized/i.test(m)) return 'O envio de e-mails ainda não foi configurado. Avise a clínica.';
  if (/PGRST202|PGRST205|42P01|schema cache/.test(m + c)) return 'O banco de dados ainda não foi montado no Supabase.';
  if (/JWT|session/i.test(m)) return 'Sua entrada venceu. Entre de novo.';
  return 'Não deu certo. Tente de novo.';
};

// ---------- Ler ----------
const ms = t => t ? Date.parse(t) : null;
const LER = {
  pacientes: (r, x) => ({ ...r, criou: ms(r.criou), desde: ms(r.desde), codigo: x.convites?.get(r.id)?.codigo || '', vence: ms(x.convites?.get(r.id)?.expira_em) }),
  receitas: r => ({ ...r, ts: ms(r.ts), vista: ms(r.vista), cancelada: r.cancelada_em ? { ts: ms(r.cancelada_em), motivo: r.cancelada_motivo } : null }),
  consultas: r => ({ ...r, hora: r.hora.slice(0, 5), confirmou: ms(r.confirmou), remarcar: ms(r.remarcar), avisosVistos: r.avisos_vistos }),
  procedimentos: r => r,
  noticias: r => ({ ...r, ts: ms(r.ts) }),
};
// O servidor entrega no máximo 1000 linhas por vez
const tudo = async (tabela, ordem = 'id') => { const l = []; for (let i = 0; ; i += 1000) { const p = await ok(sb.from(tabela).select('*').order(ordem).range(i, i + 999)); l.push(...p); if (p.length < 1000) return l; } };
let lendo = null, deNovo = false;
const ler = () => {
  if (lendo) { deNovo = true; return lendo; }
  lendo = (async () => {
    const cols = Object.keys(TABELAS), [convites, ...listas] = await Promise.all([EH_CLINICA ? tudo('ic_convites', 'paciente') : [], ...cols.map(c => tudo(TABELAS[c]))]);
    const extra = { convites: new Map(convites.map(c => [c.paciente, c])) };
    cols.forEach((col, i) => {
      const l = listas[i].map(r => LER[col](r, extra));
      // Uma leitura não pode desfazer na tela o que ainda está sendo gravado
      for (const k of Banco.fila.keys()) { const [c, id] = k.split('/'); if (c !== col) continue; const meu = achar(col, id), j = l.findIndex(x => x.id === id); if (j >= 0) l.splice(j, 1); if (meu) l.push(meu); }
      S[col] = l;
    });
    Banco.estado = 'ok'; Banco.lidoEm = Date.now(); pintar();
  })().finally(() => { lendo = null; if (deNovo) { deNovo = false; ler().catch(() => {}); } });
  return lendo;
};
let relogioLer;
const lerLogo = (t = 400) => { clearTimeout(relogioLer); relogioLer = setTimeout(() => { if (Banco.estado === 'ok') ler().catch(() => {}); }, t); };
// Abre os dados depois do login e fica ouvindo as mudanças do outro app
const abrirDados = async () => {
  Banco.estado = 'abrindo'; pintar();
  try { await ler(); } catch (e) { Banco.estado = 'fora'; Banco.erro = motivo(e); pintar(); return false; }
  Banco.canal = sb.channel('ic-mudancas'); for (const t of Object.values(TABELAS)) Banco.canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => lerLogo());
  Banco.canal.subscribe();
  return true;
};
const fecharDados = () => { if (Banco.canal) sb.removeChannel(Banco.canal); Object.assign(Banco, { canal: null, estado: 'fechado' }); Banco.links.clear(); for (const k in S) S[k] = []; };
// Se o aviso na hora falhar, relê ao voltar para o app e a cada 2 minutos
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - (Banco.lidoEm || 0) > 5000) lerLogo(0); });
setInterval(() => { if (!document.hidden) lerLogo(0); }, 120000);

// ---------- Gravar ----------
const trocar = (col, id, v) => { const i = S[col].findIndex(x => x.id === id); if (!v) { if (i >= 0) S[col].splice(i, 1); } else if (i < 0) S[col].push(v); else S[col][i] = v; };
// Mostra na hora e grava em seguida. Se falhar, a tela volta ao que estava.
const gravar = (col, id, faz, depois) => {
  const antes = achar(col, id), chave = col + '/' + id;
  trocar(col, id, depois); pintar();
  const p = (Banco.fila.get(chave) || Promise.resolve()).then(faz).then(() => true, e => { trocar(col, id, antes); pintar(); toast(semRede(e) ? 'Sem internet. Não foi salvo.' : 'Não consegui salvar. Tente de novo.'); return false; });
  Banco.fila.set(chave, p);
  p.then(() => { if (Banco.fila.get(chave) === p) Banco.fila.delete(chave); lerLogo(150); });
  return p;
};
const umaLinha = async p => { const l = await ok(p.select('id')); if (l.length !== 1) throw new Error('nada_mudou'); };
const mudar = async (col, id, campos, faz) => !achar(col, id) ? (toast('Isto já foi apagado.'), false) : gravar(col, id, faz || (() => umaLinha(sb.from(TABELAS[col]).update(campos).eq('id', id))), { ...achar(col, id), ...campos });
const apagar = (col, id) => gravar(col, id, () => umaLinha(sb.from(TABELAS[col]).delete().eq('id', id)), null);
const criar = async (col, v) => { try { const { id } = await ok(sb.from(TABELAS[col]).insert(v).select('id').single()); await ler().catch(() => {}); return id; } catch (e) { toast(semRede(e) ? 'Sem internet. Não foi salvo.' : 'Não consegui salvar. Tente de novo.'); return false; } };

// ---------- Fotos e PDFs ----------
const urlNoticia = n => n?.arquivo ? `${CFG.url}/storage/v1/object/public/ic-noticias/${n.arquivo.split('/').map(encodeURIComponent).join('/')}` : '';
// Receita é privada: o servidor dá um endereço que vale 1 hora, só para quem pode ver
const url = r => { if (!r?.arquivo) return ''; const l = Banco.links.get(r.arquivo); if (l && Date.now() - l.t < 45 * 60000) return l.u; Banco.faltam.add(r.arquivo); clearTimeout(url.t); url.t = setTimeout(pedirLinks, 20); return l?.u || ''; };
const pedirLinks = async () => {
  const l = [...Banco.faltam].slice(0, 100); if (!l.length) return; for (const a of l) Banco.faltam.delete(a);
  try { for (const x of await ok(sb.storage.from('ic-receitas').createSignedUrls(l, 3600))) if (x.signedUrl) Banco.links.set(x.path, { u: x.signedUrl, t: Date.now() }); pintar(); if (Janela.nome === 'receita' && achar('receitas', Janela.arg.id) && JANELAS.receita(Janela.arg) !== Janela.html) abrir('receita', Janela.arg, $('#dlg').className); } catch {}
  if (Banco.faltam.size) pedirLinks();
};
const guardarArquivo = async (balde, pasta, b) => { const nome = `${pasta}/${crypto.randomUUID()}.${b.type === 'application/pdf' ? 'pdf' : 'jpg'}`; await ok(sb.storage.from(balde).upload(nome, b, { contentType: b.type, upsert: false })); return nome; };
