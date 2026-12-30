// Cópia de segurança no computador da clínica. Baixa sozinha na primeira entrada do dia, se a equipe aceitar neste computador.
// Uma vez por mês vem tudo; nos outros dias, os dados completos e só as fotos e PDFs novos.

const Copia = { fazendo: false, texto: '' };
// Só em computador: o arquivo tem dados de saúde e não deve ficar em celular
const temComputador = () => matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth > 860;
const lsJson = (k, v) => { try { return JSON.parse(lsGet(k)) ?? v; } catch { return v; } };
const ultimaCopia = () => lsJson('ic-copia', null);

// ---------- Arquivo ZIP (sem compactar: foto e PDF já são compactados) ----------
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
class Zip {
  constructor() { const d = new Date(); this.partes = []; this.indice = []; this.pos = 0; this.nomes = new Set(); this.hora = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1; this.dia = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(); }
  async por(nome, conteudo) {
    const u = typeof conteudo === 'string' ? new TextEncoder().encode(conteudo) : new Uint8Array(await conteudo.arrayBuffer()), n = new TextEncoder().encode(nome), crc = crc32(u);
    if (this.nomes.has(nome)) throw new Error('nome repetido na cópia'); this.nomes.add(nome);
    const cab = (assinatura, extra) => { const b = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const p2 = v => { b.setUint16(o, v, true); o += 2; }, p4 = v => { b.setUint32(o, v, true); o += 4; }; p4(assinatura); if (extra) p2(20); p2(20); p2(0x0800); p2(0); p2(this.hora); p2(this.dia); p4(crc); p4(u.length); p4(u.length); p2(n.length); p2(0); if (extra) { p2(0); p2(0); p2(0); p4(0); p4(this.pos); } return new Uint8Array(b.buffer); };
    this.indice.push(cab(0x02014b50, true), n);
    this.partes.push(cab(0x04034b50, false), n, new Blob([u])); this.pos += 30 + n.length + u.length;
  }
  fechar() {
    const tam = this.indice.reduce((a, x) => a + x.length, 0), q = this.nomes.size, b = new DataView(new ArrayBuffer(22));
    b.setUint32(0, 0x06054b50, true); b.setUint16(8, q, true); b.setUint16(10, q, true); b.setUint32(12, tam, true); b.setUint32(16, this.pos, true);
    return new Blob([...this.partes, ...this.indice, b.buffer], { type: 'application/zip' });
  }
}

// ---------- Montar ----------
const limpar = s => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 60) || 'sem nome';
// Planilha para abrir no Excel. Célula que começa com = + - @ vira texto, para nunca rodar como fórmula
const celula = v => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const planilha = (cols, linhas) => '\ufeff' + [cols, ...linhas].map(l => l.map(celula).join(';')).join('\r\n') + '\r\n';
const dh = t => t ? new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
const br = d => d ? d.split('-').reverse().join('/') : '';
const baixarDoServidor = async u => { const r = await fetch(u); if (!r.ok) throw new Error('arquivo ' + r.status); const b = await r.blob(); if (!b.size) throw new Error('arquivo vazio'); return b; };

const montarCopia = async (tudoMesmo, contar) => {
  const nomes = Object.keys(TABELAS), listas = await Promise.all(nomes.map(c => tudo(TABELAS[c]))), d = Object.fromEntries(nomes.map((c, i) => [c, listas[i]]));
  const pac = new Map(d.pacientes.map(p => [p.id, p])), de = r => pac.get(r.pac)?.nome || '', z = new Zip(), jaTem = new Set(tudoMesmo ? [] : lsJson('ic-copia-arquivos', []));
  const curto = r => r.id.slice(0, 8), ext = a => a.endsWith('.pdf') ? '.pdf' : '.jpg';
  const novos = [
    ...d.receitas.map(r => ({ arquivo: r.arquivo, balde: 'ic-receitas', no: `receitas/${limpar(de(r))} ${r.pac.slice(0, 4)}/${deTs(r.ts)} ${limpar(r.titulo)} ${curto(r)}${ext(r.arquivo)}` })),
    ...d.noticias.map(n => ({ arquivo: n.arquivo, balde: 'ic-noticias', no: `noticias/${deTs(n.ts)} ${limpar(n.titulo)} ${curto(n)}.jpg` })),
  ].filter(x => !jaTem.has(x.arquivo));
  const vieram = [], falhou = []; let feitos = 0; contar(0, novos.length);
  for (let i = 0; i < novos.length; i += 4) {
    if (!Cli.dentro) throw new Error('saiu');
    const grupo = novos.slice(i, i + 4), rec = grupo.filter(x => x.balde === 'ic-receitas').map(x => x.arquivo);
    const links = new Map(rec.length ? (await ok(sb.storage.from('ic-receitas').createSignedUrls(rec, 600))).map(x => [x.path, x.signedUrl]) : []);
    const blobs = await Promise.allSettled(grupo.map(x => baixarDoServidor(x.balde === 'ic-receitas' ? links.get(x.arquivo) : urlNoticia(x))));
    for (const [j, b] of blobs.entries()) { if (b.status === 'fulfilled') { await z.por(grupo[j].no, b.value); vieram.push(grupo[j]); } else falhou.push(grupo[j]); }
    contar(feitos += grupo.length, novos.length);
  }
  await z.por('pacientes.csv', planilha(['Nome', 'WhatsApp', 'E-mail', 'Criou a conta em', 'Cadastrado em'], d.pacientes.map(p => [p.nome, p.tel, p.email, dh(p.criou), dh(p.ts)])));
  await z.por('consultas.csv', planilha(['Data', 'Hora', 'Paciente', 'Procedimento', 'Situação', 'Observação'], [...d.consultas].sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).map(c => [br(c.data), c.hora.slice(0, 5), de(c), c.proc, c.status, c.obs])));
  await z.por('receitas.csv', planilha(['Enviada em', 'Paciente', 'Receita', 'Tipo', 'Cancelada em', 'Motivo', 'Arquivo nesta cópia'], d.receitas.map(r => [dh(r.ts), de(r), r.titulo, r.tipo, dh(r.cancelada_em), r.cancelada_motivo, vieram.find(v => v.arquivo === r.arquivo)?.no || 'em uma cópia anterior'])));
  await z.por('cuidados.csv', planilha(['Procedimento', 'Cuidados'], d.procedimentos.map(p => [p.nome, p.cuidados])));
  await z.por('noticias.csv', planilha(['Publicada em', 'Título', 'Texto'], d.noticias.map(n => [dh(n.ts), n.titulo, n.texto])));
  await z.por('dados.json', JSON.stringify({ app: 'Image Clinic', feita_em: new Date().toISOString(), completa: tudoMesmo, ...d, arquivos: vieram, faltaram: falhou }, null, 1));
  await z.por('LEIA-ME.txt', `Cópia de segurança da Image Clinic, feita em ${dh(Date.now())}.\r\n\r\nATENÇÃO: tem dados de saúde de pacientes. Guarde em um computador com senha e não mande por e-mail nem WhatsApp.\r\n\r\n${tudoMesmo ? 'Esta é uma cópia COMPLETA: tem todos os dados, fotos e PDFs. As cópias mais antigas do que esta podem ser apagadas.' : 'Esta é uma cópia DIÁRIA: tem todos os dados, mas só as fotos e PDFs novos. Guarde junto com a última cópia completa e com as diárias feitas depois dela.'}\r\n\r\nOs arquivos .csv abrem no Excel. O dados.json serve para devolver tudo ao app: use com o arquivo supabase/4-restaurar.sql.\r\n${falhou.length ? `\r\n${falhou.length} arquivo(s) não puderam ser baixados. O app tenta de novo na próxima cópia.\r\n` : ''}`);
  return { zip: z.fechar(), vieram, falhou };
};

// ---------- Fazer ----------
const fazerCopia = async (tudoMesmo, sozinha) => {
  if (Copia.fazendo) return; const antes = ultimaCopia(), mes = hoje().slice(0, 7), completa = tudoMesmo || antes?.mes !== mes;
  Copia.fazendo = true; Copia.texto = 'Preparando a cópia.'; pintar();
  try {
    const { zip, vieram, falhou } = await montarCopia(completa, (n, t) => { Copia.texto = t ? `Baixando ${n} de ${t} arquivos.` : 'Preparando a cópia.'; pintar(); });
    if (!Cli.dentro) return;
    const a = document.createElement('a'), u = URL.createObjectURL(zip), n = new Date(); a.href = u; a.download = `Image Clinic copia ${completa ? 'completa ' : ''}${hoje()} ${String(n.getHours()).padStart(2, '0')}h${String(n.getMinutes()).padStart(2, '0')}.zip`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 120000);
    lsSet('ic-copia-arquivos', JSON.stringify([...new Set([...(completa ? [] : lsJson('ic-copia-arquivos', [])), ...vieram.map(x => x.arquivo)])]));
    lsSet('ic-copia', JSON.stringify({ quando: Date.now(), dia: hoje(), mes, faltaram: falhou.length }));
    toast(falhou.length ? `Cópia baixada, mas ${falhou.length} arquivo(s) não vieram. O app tenta de novo amanhã.` : 'Cópia de segurança baixada. Ela está na pasta Downloads.');
  } catch (e) { if (Cli.dentro) toast(semRede(e) ? 'Sem internet. A cópia de segurança não foi feita.' : 'Não consegui fazer a cópia de segurança.', { nome: 'Tentar de novo', faz: () => fazerCopia(tudoMesmo, sozinha) }); }
  finally { Copia.fazendo = false; pintar(); }
};
// Chamada depois que os dados abrem
const copiaDoDia = () => { if (temComputador() && lsGet('ic-copia-aqui') === 'sim' && ultimaCopia()?.dia !== hoje() && S.pacientes.length) fazerCopia(false, true); };

// ---------- Na tela Hoje ----------
const secaoCopia = () => {
  if (!temComputador()) return '';
  const aqui = lsGet('ic-copia-aqui'), u = ultimaCopia(), botao = (a, t, p, v = '') => `<button class="b s${p ? ' p' : ''}" data-a="${a}" data-v="${v}"${Copia.fazendo ? ' disabled' : ''}>${t}</button>`;
  const quandoFoi = u ? `Última cópia neste computador: ${u.dia === hoje() ? 'hoje' : longa(u.dia)}, às ${horaBr(new Date(u.quando).toTimeString().slice(0, 5))}.${u.faltaram ? ` ${u.faltaram} arquivo(s) não vieram.` : ''}` : 'Nenhuma cópia feita neste computador ainda.';
  return `<section class="sec" id="copia"><header><div><h2>Cópia de segurança</h2><p class="soft sm" role="status">${Copia.fazendo ? Copia.texto : quandoFoi}</p></div></header>${aqui ? `<div class="row">${botao('copiaAgora', ic('download') + 'Baixar agora', aqui !== 'sim')}${botao('copiaTudo', 'Baixar tudo de novo')}<button class="b t s" data-a="copiaAqui" data-v="${aqui === 'sim' ? 'nao' : 'sim'}">${aqui === 'sim' ? 'Parar de baixar sozinha' : 'Baixar sozinha todo dia'}</button></div>`
    : `<div class="vz" style="padding:24px"><h3>Este é o computador da clínica?</h3><p style="max-width:62ch">Se for, o app baixa uma cópia sozinho na primeira entrada de cada dia. O arquivo tem dados de saúde: só aceite em um computador com senha.</p><div class="row">${botao('copiaAqui', 'Sim, baixar aqui', true, 'sim')}${botao('copiaAqui', 'Não', false, 'nao')}</div></div>`}</section>`;
};
Object.assign(ACOES, {
  copiaAqui: d => { lsSet('ic-copia-aqui', d.v); pintar(); if (d.v === 'sim') copiaDoDia(); },
  copiaAgora: () => fazerCopia(false), copiaTudo: () => fazerCopia(true),
});
