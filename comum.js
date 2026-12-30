// O que os dois apps usam em comum: datas, frases dos avisos, cartões e janelas. Este arquivo é igual nos dois sites.

const CLINICA = {
  medica: 'Dra. Michelle Diniz',
  reg: 'CRM-MG 42308 | RQE 24395',
  frase: 'Não existe beleza sem saúde',
  instagram: CFG.instagram,
  whatsapp: CFG.whatsapp,
  endereco: 'Rua dos Otoni, 735, sala 505, Santa Efigênia, Belo Horizonte',
  bio: 'Dermatologista, com foco em saúde e beleza da pele e referência em doenças imunomediadas.',
  formacao: ['Medicina pela UFMG (2005)', 'Residência médica na Santa Casa de Belo Horizonte', 'Mestrado em Saúde Pública pela UFMG', 'Doutorado em Saúde do Adulto pela UFMG', 'Preceptora da Residência de Dermatologia da Santa Casa de BH', 'Presidente da SBD Regional Minas Gerais (gestão 2025/2026)'],
};

// ---------- Utilidades ----------
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = n => `<svg class="i" aria-hidden="true"><use href="#${n}"/></svg>`;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const primeiro = n => String(n || '').trim().split(/\s+/)[0];
const iniciais = n => String(n || '').trim().split(/\s+/).map(x => x[0] || '').slice(0, 2).join('').toUpperCase();
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
let relogioToast;
const toast = (t, acao) => {
  const e = $('#toast');
  e.hidden = false; e.textContent = t;
  if (acao) { const b = document.createElement('button'); b.textContent = acao.nome; b.onclick = () => { e.hidden = true; acao.faz(); }; e.append(b); }
  // O aviso precisa ficar por cima de uma janela aberta
  const d = $('#dlg'); (d.open ? d : document.body).append(e);
  clearTimeout(relogioToast); relogioToast = setTimeout(() => { e.hidden = true; }, acao ? 8000 : 4500);
};

// ---------- Datas (sempre no formato AAAA-MM-DD, no horário do aparelho) ----------
const DIA = 864e5;
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const lerData = s => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d); };
const hoje = () => iso(new Date());
const diasAte = s => Math.round((lerData(s) - lerData(hoje())) / DIA);
const umMesAntes = s => { const d = lerData(s), dia = d.getDate(), r = new Date(d.getFullYear(), d.getMonth() - 1, 1); r.setDate(Math.min(dia, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return iso(r); };
const fmt = (s, o) => lerData(s).toLocaleDateString('pt-BR', o);
const ddmm = s => fmt(s, { day: '2-digit', month: '2-digit' });
const semana = s => fmt(s, { weekday: 'long' });
const longa = s => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
const deTs = t => iso(new Date(t));
const horaBr = h => { const [a, b] = String(h || '').split(':'); return a ? Number(a) + 'h' + (b && b !== '00' ? b : '') : ''; };

// ---------- Avisos ----------
// Etapas: um mês antes, uma semana antes, um dia antes e o próprio dia
const etapa = c => { const n = diasAte(c.data); if (n < 0) return ''; if (n === 0) return 'hoje'; if (n === 1) return 'dia'; if (n <= 7) return 'sem'; return hoje() >= umMesAntes(c.data) ? 'mes' : ''; };
const tituloEtapa = c => { const n = diasAte(c.data); return n === 0 ? 'É hoje' : n === 1 ? 'É amanhã' : n === 7 ? 'Falta 1 semana' : n < 7 ? `Faltam ${n} dias` : umMesAntes(c.data) === hoje() ? 'Falta 1 mês' : `Faltam ${n} dias`; };
const artigo = p => {
  const x = norm(p).split(/\s+/)[0];
  if (/^(plasma|sculptra|mapa)$/.test(x)) return 'um ';
  if (/[aeiou]s$/.test(x)) return ''; // plural: "Você tem fios de PDO"
  return /(a|ao|gem|ade|ise|^luz)$/.test(x) ? 'uma ' : 'um ';
};
const quando = c => { const n = diasAte(c.data), h = c.hora ? `, às ${horaBr(c.hora)}` : ''; return n === 0 ? `hoje, ${semana(c.data)}, ${ddmm(c.data)}${h}` : n === 1 ? `amanhã, ${semana(c.data)}, ${ddmm(c.data)}${h}` : `no dia ${ddmm(c.data)}, ${semana(c.data)}${h}`; };
const cap = s => String(s || '').replace(/^./, x => x.toUpperCase());
// "Botox" no meio da frase vira "botox"; siglas como "LED" ficam como estão
const procFrase = p => /^[A-ZÀ-Ý][a-zà-ÿ]/.test(p) ? p[0].toLowerCase() + p.slice(1) : p;
const frase = c => `Você tem ${artigo(c.proc)}${procFrase(c.proc)} ${quando(c)}`;
const fraseHtml = c => esc(frase(c)).replace(/\S+-feira|às \S+$/g, '<span class="nb">$&</span>'); // não quebra "segunda-feira" no meio
const cuidadoDe = c => S.procedimentos.find(p => norm(p.nome) === norm(c.proc))?.cuidados || '';
const zap = (tel, t) => `https://wa.me/${String(tel).replace(/\D/g, '')}?text=${encodeURIComponent(t)}`;
const telOk = t => { let n = String(t || '').replace(/\D/g, ''); if (n.length === 10 || n.length === 11) n = '55' + n; return /^55\d{10,11}$/.test(n) ? n : ''; };
const INSTA = `https://www.instagram.com/${CLINICA.instagram}/`;

// ---------- Arquivos: fotos e PDFs ----------
// Reduz a foto sem perder a leitura do texto
const reduzir = (f, max = 2000, q = .86) => new Promise((ok, erro) => {
  const u = URL.createObjectURL(f), i = new Image();
  i.onload = () => { const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? ok(b) : erro(new Error('foto')), 'image/jpeg', q); };
  i.onerror = () => { URL.revokeObjectURL(u); erro(new Error('foto')); };
  i.src = u;
});
// Só diz se o PDF tem uma assinatura digital dentro. Não confere se ela é válida.
const temAssinatura = async f => /\/ByteRange\s*\[/.test(new TextDecoder('latin1').decode(await f.arrayBuffer()));
// No celular abre o "Compartilhar" (salvar em Arquivos, mandar para a farmácia). No computador, baixa.
const baixar = async (nome, dados, tipo) => {
  const f = new File([dados], nome, { type: tipo });
  if (tipo !== 'text/calendar' && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  const u = URL.createObjectURL(f), a = document.createElement('a');
  a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  return true;
};

// ---------- Agenda do celular: avisa mesmo com o app fechado ----------
const icsTxt = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
const agendaIcs = c => {
  const d = c.data.replace(/-/g, ''), h = (c.hora || '09:00').replace(':', '') + '00', al = (t, x) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsTxt(x), 'TRIGGER:' + t, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Image Clinic//Consultas//PT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + c.id + '@imageclinic', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', `DTSTART:${d}T${h}`, 'DURATION:PT1H', 'SUMMARY:' + icsTxt(`${cap(c.proc)} - Image Clinic`), 'LOCATION:' + icsTxt(CLINICA.endereco), 'DESCRIPTION:' + icsTxt(cuidadoDe(c) || CLINICA.medica), ...al('-P30D', `${cap(c.proc)} em 1 mês`), ...al('-P7D', `${cap(c.proc)} em 1 semana`), ...al('-P1D', `${cap(c.proc)} amanhã`), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
};

// ---------- Janela (formulários, receita aberta, avisos) ----------
const Janela = { nome: '', arg: null };
const JANELAS = {};
const abrir = (nome, arg = {}, classe = '') => { const d = $('#dlg'); document.body.append($('#toast')); Janela.nome = nome; Janela.arg = arg; d.className = classe; d.innerHTML = Janela.html = JANELAS[nome](arg); if (!d.open) d.showModal(); d.scrollTop = 0; };
const fechar = () => { const d = $('#dlg'); document.body.append($('#toast')); if (d.open) d.close(); d.innerHTML = ''; Janela.nome = ''; };
const topoJanela = t => `<div class="dh"><h2>${t}</h2><button type="button" class="ib" data-a="fechar" aria-label="Fechar">${ic('x')}</button></div>`;
const ACOES = {}, ENVIOS = {}, TROCAS = {}, ESCRITAS = {};

// Começo da lista de últimas consultas: o primeiro cadastro, mesmo que a pessoa troque de e-mail depois
const desde = p => p.desde || p.criou;

// ---------- O que cada paciente pode ver ----------
const porData = (a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''));
const proximasDe = id => S.consultas.filter(c => c.pac === id && c.status === 'marcada' && c.data >= hoje()).sort(porData);
const receitasDe = id => S.receitas.filter(r => r.pac === id && !r.cancelada).sort((a, b) => b.ts - a.ts);
// As últimas consultas contam a partir do dia em que a pessoa criou a conta
const ultimasDe = p => p.criou ? S.consultas.filter(c => c.pac === p.id && c.status === 'veio' && c.data >= deTs(desde(p))).sort((a, b) => porData(b, a)) : [];
const noticiasTodas = () => [...S.noticias].sort((a, b) => b.ts - a.ts);

// ---------- Partes que se repetem ----------
// Enquanto o endereço da foto não chega do servidor, mostra um fundo areia
const foto = (u, alt = '') => u ? `<img src="${esc(u)}" alt="${alt}" loading="lazy">` : '<span class="foto0"></span>';
const blocoData = d => `<span class="q"><b>${lerData(d).getDate()}</b><small>${fmt(d, { month: 'short' }).replace('.', '')}</small></span>`;
const cartaoReceita = (r, acao = 'verReceita') => `<button class="rc${r.cancelada ? ' x' : ''}" data-a="${acao}" data-id="${esc(r.id)}"><span class="fo">${r.tipo === 'pdf' ? `<span class="pdf">${ic('file-text')}<span>Receita em PDF</span></span>` : foto(url(r), 'Foto da receita')}${r.cancelada ? '<span class="pill r">Cancelada</span>' : acao === 'verReceita' && !r.vista ? '<span class="pill v">Nova</span>' : ''}</span><span><b>${esc(r.titulo || 'Receita')}</b><span class="soft sm">${longa(deTs(r.ts))}</span></span></button>`;
const resumo = (t, n = 105) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length <= n ? x : x.slice(0, n).replace(/\s+\S*$/, '') + ' […]'; };
const cartaoNoticia = (n, acoes = '') => acoes
  ? `<article class="no">${foto(urlNoticia(n))}<h2>${esc(n.titulo)}</h2><p>${esc(resumo(n.texto))}</p>${acoes}</article>`
  : `<button class="no" data-a="lerNoticia" data-id="${esc(n.id)}">${foto(urlNoticia(n))}<h2>${esc(n.titulo)}</h2><p>${esc(resumo(n.texto))}</p></button>`;
const linkInsta = (c = '') => `<a class="b ${c}" href="${INSTA}" target="_blank" rel="noopener">${ic('instagram')}<span>Instagram</span></a>`;
const linkZap = (c = '') => `<a class="b ${c}" href="${esc(zap(CLINICA.whatsapp, 'Olá! Gostaria de falar com a clínica da Dra. Michelle.'))}" target="_blank" rel="noopener">${ic('message-circle')}<span>WhatsApp</span></a>`;

// ---------- Receita aberta ----------
JANELAS.receita = ({ id, equipe }) => {
  const r = achar('receitas', id); if (!r) return '';
  const pdf = r.tipo === 'pdf', u = esc(url(r));
  return `<div class="dg">${topoJanela(esc(r.titulo || 'Receita'))}<p class="soft">Enviada em ${longa(deTs(r.ts))}${equipe ? ` para ${esc(P(r.pac)?.nome)}` : ''}${equipe && r.vista ? `. Aberta pelo paciente em ${longa(deTs(r.vista))}` : ''}</p>
  ${r.cancelada ? `<p class="ama">Cancelada em ${longa(deTs(r.cancelada.ts))}. Motivo: ${esc(r.cancelada.motivo)}. O paciente não vê mais esta receita.</p>` : ''}
  ${pdf ? `<div class="vz">${ic('file-text')}<h3>Receita em PDF</h3><p>${r.assinado ? 'Este arquivo tem assinatura digital. Mostre ou envie o próprio PDF na farmácia: um print dele não vale como assinado.' : 'Não achamos assinatura digital neste PDF. A farmácia pode pedir a receita original.'}</p></div>` : `<div class="vw" id="vw">${foto(url(r), 'Foto da receita')}</div>`}
  <div class="row">${pdf ? '' : `<button class="b" data-a="zoom">${ic('zoom-in')}Aumentar</button>`}<a class="b${pdf ? ' p' : ''}" href="${u}" target="_blank" rel="noopener">${ic('external-link')}Abrir ${pdf ? 'o PDF' : 'em tela cheia'}</a><button class="b" data-a="baixarReceita" data-id="${esc(r.id)}">${ic('download')}Baixar</button></div>
  ${pdf ? '' : '<p class="ama">A foto não substitui a receita original. Para antibiótico e remédio controlado, leve o papel à farmácia ou peça à clínica o PDF com assinatura digital.</p>'}
  ${equipe && !r.cancelada ? `<div class="row" style="border-top:1px solid var(--line);padding-top:16px"><button class="b t" data-a="pedirCancelar" data-id="${esc(r.id)}">${ic('ban')}Cancelar esta receita</button></div>` : ''}</div>`;
};

// ---------- Botões que existem nos dois apps ----------
Object.assign(ACOES, {
  fechar: () => fechar(),
  zoom: (d, b) => { const z = $('#vw').classList.toggle('z'); b.innerHTML = ic(z ? 'zoom-out' : 'zoom-in') + (z ? 'Diminuir' : 'Aumentar'); },
  baixarReceita: async d => { const r = achar('receitas', d.id), pdf = r.tipo === 'pdf'; try { const x = await fetch(url(r)); if (!x.ok) throw 0; await baixar(`receita-${deTs(r.ts)}.${pdf ? 'pdf' : 'jpg'}`, await x.blob(), pdf ? 'application/pdf' : 'image/jpeg'); } catch { toast('Não consegui baixar. Use o botão Abrir e salve de lá.'); } },
});
JANELAS.certeza = a => `<div class="dg">${topoJanela(a.titulo)}<p>${a.texto}</p><div class="row"><button class="b p" data-a="${a.acao}" data-id="${esc(a.id)}">${a.sim}</button><button class="b t" data-a="fechar">Voltar</button></div></div>`;
const erroLogin = t => { const e = $('#erro'); if (e) e.textContent = t; return false; };
