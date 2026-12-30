// App da clínica: uma entrada só, com senha. A equipe usa a mesma conta.

const Cli = { dentro: false, aba: 'hoje', pac: '', aberto: false, busca: '', agenda: 'proximas', trocarConta: false };

// ---------- Listas do dia ----------
const ativas = () => S.consultas.filter(c => c.status === 'marcada' && P(c.pac)).sort(porData);
const semResposta = () => ativas().filter(c => c.data < hoje());
const deHoje = () => ativas().filter(c => c.data === hoje());
const paraAvisar = () => ativas().filter(c => ['mes', 'sem', 'dia'].includes(etapa(c)) && !c.avisados?.[etapa(c)] && !c.remarcar);
const paraRemarcar = () => ativas().filter(c => c.remarcar && c.data >= hoje());
const textoAviso = c => { const cui = etapa(c) === 'mes' ? '' : cuidadoDe(c); return `Olá, ${primeiro(P(c.pac).nome)}! Aqui é da Image Clinic, da ${CLINICA.medica}. Lembrete: ${frase(c).replace('Você', 'você')}.${cui ? `\n\nAntes do procedimento:\n${cui}` : ''}\n\n${c.confirmou ? 'Sua presença já está confirmada. Até lá!' : 'Pode confirmar sua presença?'}`; };

// ---------- Linhas ----------
const situacao = c => !P(c.pac).criou ? '<span class="pill">Ainda sem conta no app</span>' : c.confirmou ? `<span class="pill">${ic('check')}Confirmou</span>` : c.remarcar ? '<span class="pill am">Pediu para remarcar</span>' : '<span class="pill">Sem resposta</span>';
const linhaConsulta = (c, z, comNome = true) => `<div class="ln">${blocoData(c.data)}<div><h3>${comNome ? esc(P(c.pac).nome) : esc(cap(c.proc))}</h3><p class="soft">${comNome ? esc(cap(c.proc)) + ', ' : ''}${semana(c.data)}${c.hora ? ', às ' + horaBr(c.hora) : ''}</p></div><div class="z row" style="gap:6px">${z}</div></div>`;
const veioFaltou = c => `<button class="b p s" data-a="veio" data-id="${esc(c.id)}">${ic('check')}Veio</button><button class="b s" data-a="faltou" data-id="${esc(c.id)}">Faltou</button>`;
const editarCancelar = c => `<button class="ib" data-a="editarConsulta" data-id="${esc(c.id)}" aria-label="Mudar a consulta de ${esc(P(c.pac).nome)}" title="Mudar">${ic('pencil')}</button><button class="ib" data-a="cancelarConsulta" data-id="${esc(c.id)}" aria-label="Cancelar a consulta de ${esc(P(c.pac).nome)}" title="Cancelar">${ic('trash-2')}</button>`;
const secao = (t, sub, l, vazio, botao = '') => `<section class="sec"><header><div><h2>${t}${l.length ? ` (${l.length})` : ''}</h2>${sub ? `<p class="soft sm">${sub}</p>` : ''}</div>${botao}</header>${l.length ? `<div>${l.join('')}</div>` : `<p class="soft">${vazio}</p>`}</section>`;

// ---------- Telas ----------
const CABAS = { hoje: ['Hoje', 'bell'], pacientes: ['Pacientes', 'users-round'], agenda: ['Agenda', 'calendar-days'], cuidados: ['Cuidados', 'clipboard-list'], noticias: ['Notícias', 'newspaper'] };
const CTELAS = {};
CTELAS.hoje = () => `<div class="mh"><div><h1>Hoje</h1><p class="soft">${fmt(hoje(), { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, x => x.toUpperCase())}</p></div><div class="row"><button class="b p" data-a="novaConsulta">${ic('calendar-plus')}Marcar consulta</button></div></div>`
  + (paraRemarcar().length ? secao('Pediram para remarcar', '', paraRemarcar().map(c => linhaConsulta(c, `<button class="b p s" data-a="editarConsulta" data-id="${esc(c.id)}">Mudar a data</button>`)), '') : '')
  + (semResposta().length ? secao('Quem veio?', 'Só quem veio aparece nas últimas consultas do paciente.', semResposta().map(c => linhaConsulta(c, veioFaltou(c))), '') : '')
  + secao('Consultas de hoje', '', deHoje().map(c => linhaConsulta(c, situacao(c) + veioFaltou(c))), 'Nenhuma consulta hoje.')
  + secao('Avisar pelo WhatsApp', 'A mensagem já abre escrita. É só conferir e enviar.', paraAvisar().map(c => { const t = telOk(P(c.pac).tel); return linhaConsulta(c, `<span class="pill ${etapa(c) === 'dia' ? 'v' : 'am'}">${tituloEtapa(c)}</span>` + (t ? `<a class="b p s" data-a="avisei" data-id="${esc(c.id)}" href="${esc(zap(t, textoAviso(c)))}" target="_blank" rel="noopener">${ic('message-circle')}Avisar</a>` : `<button class="b s" data-a="editarPaciente" data-id="${esc(c.pac)}">Pôr o WhatsApp</button>`)); }), 'Todo mundo já foi avisado.') + secaoCopia();
const combina = p => norm(p.nome).includes(norm(Cli.busca));
CTELAS.pacientes = () => {
  const l = [...S.pacientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')), p = P(Cli.pac) || l[0];
  return `<div class="mh pp"><h1>Pacientes</h1><button class="b p" data-a="novoPaciente">${ic('plus')}Novo paciente</button></div>${l.length ? `<div class="cx${Cli.aberto ? ' op' : ''}"><div class="ls col" style="gap:10px"><label class="srch"><span class="vh">Procurar paciente</span>${ic('search')}<input id="busca" data-i="busca" value="${esc(Cli.busca)}" placeholder="Procurar paciente" autocomplete="off"></label><div id="lista">${l.map(x => `<button class="mi"${combina(x) ? '' : ' hidden'} id="pc-${esc(x.id)}" data-a="verPaciente" data-id="${esc(x.id)}" aria-pressed="${x === p}"><span class="av1">${esc(iniciais(x.nome))}</span><b>${esc(x.nome)}</b><small>${x.criou ? 'Já tem conta' : 'Ainda não criou a conta'}</small></button>`).join('')}<p class="soft" id="ninguem" style="padding:12px"${l.some(combina) ? ' hidden' : ''}>Ninguém com esse nome.</p></div></div><div class="one">${fichaPaciente(p)}</div></div>` : '<div class="vz"><h2>Nenhum paciente ainda</h2><p>Crie o primeiro. O app gera o código para ele entrar.</p></div>'}`;
};
const fichaPaciente = p => {
  const t = telOk(p.tel), pac = primeiro(p.nome), rs = S.receitas.filter(r => r.pac === p.id).sort((a, b) => b.ts - a.ts), prox = proximasDe(p.id), pend = semResposta().filter(c => c.pac === p.id), ult = S.consultas.filter(c => c.pac === p.id && ['veio', 'faltou'].includes(c.status)).sort((a, b) => porData(b, a));
  return `<div class="row" style="flex-wrap:nowrap;margin-bottom:16px"><button class="ib bk1" data-a="voltarLista" aria-label="Voltar para a lista">${ic('arrow-left')}</button><h2 style="flex:1">${esc(p.nome)}</h2><button class="b t s" data-a="editarPaciente" data-id="${esc(p.id)}">${ic('pencil')}Editar</button></div>
  <section class="fic">${p.criou ? `<div><b>Conta criada em ${longa(deTs(p.criou))}</b><p class="soft" style="overflow-wrap:anywhere">${esc(p.email)}</p></div>` : p.vence > Date.now() ? `<div><p class="soft">Código para ${esc(pac)} criar a conta</p><p class="cod">${esc(p.codigo)}</p><p class="soft sm">Vale até ${ddmm(deTs(p.vence))} e só funciona uma vez.</p></div><div class="row"><button class="b s" data-a="copiarCodigo" data-v="${esc(p.codigo)}">${ic('copy')}Copiar</button>${t ? `<a class="b s" href="${esc(zap(t, `Olá, ${pac}! Aqui é da Image Clinic, da ${CLINICA.medica}. Para ver suas receitas e consultas no celular:\n\n1. Abra ${CFG.appDoPaciente}\n2. Toque em Criar conta e use o código ${p.codigo}\n\nO código vale por 30 dias.`))}" target="_blank" rel="noopener">${ic('message-circle')}Enviar no WhatsApp</a>` : ''}</div>` : `<div><b>O código venceu</b><p class="soft">Gere outro para ${esc(pac)} criar a conta.</p></div><div><button class="b s" data-a="recadastrar" data-id="${esc(p.id)}">Gerar código novo</button></div>`}</section>
  <section class="sec"><header><h2>Receitas</h2><button class="b p s" data-a="novaReceita" data-id="${esc(p.id)}">${ic('camera')}Enviar receita</button></header>${rs.length ? `<div class="rcs">${rs.map(r => cartaoReceita(r, 'verReceitaEquipe')).join('')}</div>` : '<p class="soft">Nenhuma receita enviada.</p>'}</section>
  ${secao('Próximas consultas', '', prox.map(c => linhaConsulta(c, situacao(c) + editarCancelar(c), false)), 'Nenhuma consulta marcada.', `<button class="b s" data-a="novaConsulta" data-id="${esc(p.id)}">${ic('calendar-plus')}Marcar</button>`)}
  ${pend.length ? secao('Quem veio?', '', pend.map(c => linhaConsulta(c, veioFaltou(c), false)), '') : ''}
  ${secao('Últimas consultas', p.criou ? `${esc(pac)} só vê as que veio a partir de ${longa(deTs(desde(p)))}.` : `${esc(pac)} começa a ver depois de criar a conta.`, ult.map(c => linhaConsulta(c, `<span class="pill${c.status === 'faltou' ? ' r' : ''}">${c.status === 'veio' ? 'Veio' : 'Faltou'}</span><button class="b t s" data-a="desfazerPresenca" data-id="${esc(c.id)}">Corrigir</button>`, false)), 'Nenhuma ainda.')}`;
};
CTELAS.agenda = () => {
  const fut = Cli.agenda === 'proximas', l = fut ? ativas().filter(c => c.data >= hoje()) : S.consultas.filter(c => P(c.pac) && c.status !== 'cancelada' && c.data < hoje()).sort((a, b) => porData(b, a));
  let mes = '';
  return `<div class="mh"><h1>Agenda</h1><button class="b p" data-a="novaConsulta">${ic('calendar-plus')}Marcar consulta</button></div><div class="sg" style="max-width:360px;margin-bottom:22px;color:#2b2a29"><button data-a="agendaVer" data-v="proximas" aria-pressed="${fut}">Próximas</button><button data-a="agendaVer" data-v="passadas" aria-pressed="${!fut}">Passadas</button></div>${l.map(c => { const m = fmt(c.data, { month: 'long', year: 'numeric' }), t = m === mes ? '' : `<h2 style="margin:${mes ? '34px' : '0'} 0 12px">${m.replace(/^./, x => x.toUpperCase())}</h2>`; mes = m; return t + linhaConsulta(c, fut ? situacao(c) + editarCancelar(c) : c.status === 'marcada' ? veioFaltou(c) : `<span class="pill${c.status === 'faltou' ? ' r' : ''}">${c.status === 'veio' ? 'Veio' : 'Faltou'}</span>`); }).join('') || '<p class="soft">Nada aqui.</p>'}`;
};
CTELAS.cuidados = () => `<div class="mh"><div><h1>Cuidados antes do procedimento</h1><p class="soft" style="max-width:60ch">Escreva uma vez. O texto aparece para todo paciente com esse procedimento marcado.</p></div><button class="b p" data-a="novoCuidado">${ic('plus')}Novo procedimento</button></div>${S.procedimentos.length ? `<div class="prs">${[...S.procedimentos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(p => `<article class="pr1"><header><h3>${esc(p.nome)}</h3><button class="ib" data-a="editarCuidado" data-id="${esc(p.id)}" aria-label="Editar ${esc(p.nome)}">${ic('pencil')}</button></header><p class="ftx">${esc(p.cuidados) || '<span class="soft">Sem cuidados escritos.</span>'}</p></article>`).join('')}</div>` : '<p class="soft">Nenhum procedimento ainda.</p>'}`;
CTELAS.noticias = () => `<div class="mh"><div><h1>Notícias</h1><p class="soft">Aparecem para todos os pacientes, a mais nova primeiro.</p></div><button class="b p" data-a="novaNoticia">${ic('plus')}Nova notícia</button></div>${S.noticias.length ? `<div class="nts nc">${noticiasTodas().map(n => cartaoNoticia(n, `<div class="row" style="gap:4px;margin-left:-12px"><button class="b t s" data-a="editarNoticia" data-id="${esc(n.id)}">${ic('pencil')}Editar</button><button class="b t s" data-a="apagarNoticia" data-id="${esc(n.id)}">${ic('trash-2')}Apagar</button></div>`)).join('')}</div>` : '<p class="soft">Nenhuma notícia ainda.</p>'}`;

// Lembra o e-mail neste aparelho: depois da primeira vez, a equipe só digita a senha
const telaSenha = () => { const conta = Cli.trocarConta ? '' : lsGet('ic-clinica-conta'); return `<div class="dl"><div class="ph" role="img" aria-label="${CLINICA.medica} sorrindo no consultório"></div><form class="fm" data-f="senha"><div><h1 style="font-size:clamp(40px,5vw,60px)">Image Clinic</h1><p style="font:400 clamp(24px,3vw,32px)/1.2 Belleza,sans-serif;color:var(--act);margin-top:6px">Área da clínica</p></div>${conta ? `<input type="hidden" name="email" value="${esc(conta)}">` : '<label for="conta">E-mail da clínica<input id="conta" name="email" type="email" autocomplete="username" required></label>'}<label for="senha">Senha da clínica<input id="senha" name="senha" type="password" autocomplete="current-password" required></label><p class="err" id="erro" role="alert"></p><button class="b p">Entrar</button><div class="row">${conta ? '<button type="button" class="b t s" data-a="trocarConta">Usar outro e-mail</button>' : ''}${podeInstalar() ? '<button type="button" class="b t s" data-a="instalar">Instalar no celular</button>' : ''}</div></form></div>`; };
const TelaDoApp = () => {
  if (!Cli.dentro) return telaSenha();
  if (Banco.estado !== 'ok') return estadoBanco();
  const n = paraRemarcar().length + semResposta().length + paraAvisar().length;
  return `<div class="dk"><aside class="sb"><span class="bn">Image Clinic</span><p>Área da clínica</p>${Object.entries(CABAS).map(([k, [l, i]]) => `<button class="nv" id="cb-${k}" data-a="cAba" data-v="${k}"${k === Cli.aba ? ' aria-current="page"' : ''}>${ic(i)}${l}${k === 'hoje' && n ? `<em>${n}<span class="vh"> para fazer</span></em>` : ''}</button>`).join('')}<div class="sf"><button class="nv" data-a="sair">${ic('log-out')}Sair</button></div></aside><main class="mn"><div class="mo"><b>Image Clinic</b><button class="b t s" data-a="sair">Sair</button></div>${CTELAS[Cli.aba]()}</main></div>`;
};

// ---------- Janelas ----------
const pe = (ok, extra = '') => `<p class="err" id="jerro" role="alert"></p><div class="row"><button class="b p" id="jok">${ok}</button><button type="button" class="b t" data-a="fechar">Cancelar</button>${extra}</div>`;
const jerro = t => { const e = $('#jerro'); if (e) e.textContent = t; return false; };
JANELAS.paciente = ({ id }) => { const p = P(id); return `<form class="dg" data-f="paciente">${topoJanela(p ? 'Editar paciente' : 'Novo paciente')}<label for="pn">Nome completo<input id="pn" name="nome" required maxlength="80" value="${esc(p?.nome)}" autocomplete="off"></label><label for="pt">WhatsApp com DDD<input id="pt" name="tel" type="tel" maxlength="20" value="${esc(p?.tel)}" placeholder="(31) 90000-0000" autocomplete="off"></label><p class="sm soft">O WhatsApp serve para mandar o código e os avisos.</p>${pe(p ? 'Salvar' : 'Criar e gerar código', p?.criou ? `<button type="button" class="b t" data-a="pedirRecadastro" data-id="${esc(id)}">Liberar novo cadastro</button>` : '')}</form>`; };
JANELAS.consulta = ({ id, pac }) => { const c = achar('consultas', id), v = c || { pac }; return `<form class="dg" data-f="consulta">${topoJanela(c ? 'Mudar consulta' : 'Marcar consulta')}<label for="cp">Paciente<select id="cp" name="pac" required data-i="previa"${c ? ' disabled' : ''}><option value="">Escolha</option>${[...S.pacientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(p => `<option value="${esc(p.id)}"${p.id === v.pac ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label><label for="cq">Procedimento<input id="cq" name="proc" required maxlength="60" list="procs" data-i="previa" value="${esc(v.proc)}" placeholder="Ex.: botox" autocomplete="off"></label><datalist id="procs">${S.procedimentos.map(p => `<option value="${esc(p.nome)}">`).join('')}</datalist><div class="g2"><label for="cd">Data<input id="cd" name="data" type="date" required data-i="previa" value="${esc(v.data)}"></label><label for="ch">Horário<input id="ch" name="hora" type="time" required data-i="previa" value="${esc(v.hora)}"></label></div><label for="co">Recado para o paciente (opcional)<input id="co" name="obs" maxlength="140" value="${esc(v.obs)}" placeholder="Ex.: traga seus exames"></label><div class="par" id="previa">${previaConsulta(v)}</div>${pe(c ? 'Salvar' : 'Marcar')}</form>`; };
const previaConsulta = c => { const p = P(c.pac); return !c.proc || !c.data || !/^20\d\d-/.test(c.data) ? 'Preencha para ver como fica no app do paciente.' : `No app ${p ? 'de ' + esc(primeiro(p.nome)) : 'do paciente'} vai aparecer:<b>“${fraseHtml(c)}”</b>${c.data < hoje() ? 'Esta data já passou. A consulta vai direto para “Quem veio?”.' : cuidadoDe(c) ? '' : 'Este procedimento ainda não tem cuidados escritos.'}`; };
JANELAS.receitaNova = ({ pac }) => `<form class="dg" data-f="receita">${topoJanela('Enviar receita')}<div class="par">Esta receita vai para<b>${esc(P(pac)?.nome)}</b></div><div id="rprev"><label class="up" for="rf">${ic('camera')}<span>Tirar foto ou escolher arquivo</span><span class="sm soft">Foto da receita ou PDF com assinatura digital</span><input class="vh" id="rf" type="file" accept="image/*,application/pdf" data-c="receitaArquivo"></label></div><label for="rt">Nome da receita<input id="rt" name="titulo" required maxlength="60" placeholder="Ex.: Creme para o rosto" autocomplete="off"></label><p class="sm soft">Depois de enviada, ninguém altera. Se errar, dá para cancelar, e o cancelamento fica registrado.</p>${pe('Conferi, enviar')}</form>`;
JANELAS.cancelarReceita = ({ id }) => { const r = achar('receitas', id); return `<form class="dg" data-f="cancelarReceita">${topoJanela('Cancelar receita')}<p>“${esc(r?.titulo)}” some do app de ${esc(P(r?.pac)?.nome)}. Aqui ela continua guardada, com a data e o motivo.</p><label for="rm">Motivo<select id="rm" name="motivo" required><option value="">Escolha</option>${['Era de outro paciente', 'Receita errada', 'Foto ilegível', 'Tratamento mudou'].map(x => `<option>${x}</option>`).join('')}</select></label>${pe('Cancelar receita')}</form>`; };
JANELAS.cuidado = ({ id }) => { const p = achar('procedimentos', id); return `<form class="dg" data-f="cuidado">${topoJanela(p ? 'Editar procedimento' : 'Novo procedimento')}<label for="qn">Procedimento<input id="qn" name="nome" required maxlength="60" value="${esc(p?.nome)}" autocomplete="off"></label><label for="qc">Cuidados antes<textarea id="qc" name="cuidados" rows="6" maxlength="900">${esc(p?.cuidados)}</textarea></label>${pe('Salvar', p ? `<button type="button" class="b t" data-a="apagarCuidado" data-id="${esc(id)}">Apagar</button>` : '')}</form>`; };
JANELAS.noticia = ({ id }) => { const n = achar('noticias', id); return `<form class="dg" data-f="noticia">${topoJanela(n ? 'Editar notícia' : 'Nova notícia')}<div class="pv" id="nprev">${n?.arquivo ? foto(urlNoticia(n), 'Foto atual') : ''}</div><label class="b" for="nf" style="display:flex;width:fit-content">${ic('image-plus')}${n?.arquivo ? 'Trocar foto' : 'Escolher foto'}<input class="vh" id="nf" type="file" accept="image/*" data-c="noticiaFoto"></label><label for="nt">Título<input id="nt" name="titulo" required maxlength="110" value="${esc(n?.titulo)}" autocomplete="off"></label><label for="nx">Texto<textarea id="nx" name="texto" rows="8" required maxlength="6000">${esc(n?.texto)}</textarea></label>${pe(n ? 'Salvar' : 'Publicar')}</form>`; };

// ---------- Botões ----------
const presenca = async (id, status) => { const nome = primeiro(P(achar('consultas', id).pac).nome); if (await mudar('consultas', id, { status })) toast(status === 'veio' ? `Entrou nas últimas consultas de ${nome}.` : `Falta de ${nome} registrada.`, { nome: 'Desfazer', faz: () => mudar('consultas', id, { status: 'marcada' }) }); };
Object.assign(ACOES, {
  cAba: d => { Cli.aba = d.v; Cli.aberto = false; pintar(); scrollTo(0, 0); },
  sair: () => trancar(), trocarConta: () => { Cli.trocarConta = true; pintar(); $('#conta')?.focus(); },
  veio: d => presenca(d.id, 'veio'), faltou: d => presenca(d.id, 'faltou'),
  desfazerPresenca: d => { mudar('consultas', d.id, { status: 'marcada' }); toast('Marque de novo na aba Hoje.'); },
  avisei: d => { setTimeout(async () => { const c = achar('consultas', d.id), e = etapa(c), antes = c.avisados || {}; if (await mudar('consultas', c.id, { avisados: { ...antes, [e]: Date.now() } })) toast('Marcado como avisado.', { nome: 'Desfazer', faz: () => mudar('consultas', c.id, { avisados: { ...antes, [e]: null } }) }); }, 400); },
  novaConsulta: d => abrir('consulta', { pac: d.id || '' }), editarConsulta: d => abrir('consulta', { id: d.id }),
  cancelarConsulta: d => { const c = achar('consultas', d.id); abrir('certeza', { titulo: 'Cancelar consulta', texto: `${esc(cap(c.proc))} de ${esc(P(c.pac).nome)}, dia ${ddmm(c.data)}. Ela some do app do paciente. Avise a pessoa também.`, sim: 'Cancelar consulta', acao: 'cancelarConsultaSim', id: c.id }); },
  cancelarConsultaSim: async d => { fechar(); if (await mudar('consultas', d.id, { status: 'cancelada' })) toast('Consulta cancelada.', { nome: 'Desfazer', faz: () => mudar('consultas', d.id, { status: 'marcada' }) }); },
  agendaVer: d => { Cli.agenda = d.v; pintar(); },
  verPaciente: d => { Cli.pac = d.id; Cli.aberto = true; pintar(); scrollTo(0, 0); }, voltarLista: () => { Cli.aberto = false; pintar(); },
  novoPaciente: () => abrir('paciente'), editarPaciente: d => abrir('paciente', { id: d.id }),
  pedirRecadastro: d => abrir('certeza', { titulo: 'Liberar novo cadastro', texto: `Use se ${esc(P(d.id).nome)} trocou de e-mail. A entrada atual para de funcionar e o app gera um código novo. Receitas e consultas continuam guardadas.`, sim: 'Gerar código novo', acao: 'recadastrar', id: d.id }),
  recadastrar: async d => { fechar(); try { await rpc('ic_novo_codigo', { p_paciente: d.id }); await ler(); toast('Código novo pronto.'); } catch (e) { toast(motivo(e)); } },
  copiarCodigo: async d => { try { await navigator.clipboard.writeText(d.v); toast('Código copiado.'); } catch { toast('Não consegui copiar. Selecione o código e copie.'); } },
  novaReceita: d => abrir('receitaNova', { pac: d.id }), verReceitaEquipe: d => abrir('receita', { id: d.id, equipe: true }, 'larga'), pedirCancelar: d => abrir('cancelarReceita', { id: d.id }),
  novoCuidado: () => abrir('cuidado'), editarCuidado: d => abrir('cuidado', { id: d.id }),
  apagarCuidado: async d => { const p = achar('procedimentos', d.id); fechar(); const { id, nome, cuidados } = p, v = { nome, cuidados }; if (await apagar('procedimentos', id)) toast('Procedimento apagado.', { nome: 'Desfazer', faz: () => criar('procedimentos', v) }); },
  novaNoticia: () => abrir('noticia'), editarNoticia: d => abrir('noticia', { id: d.id }),
  apagarNoticia: async d => { const { id, titulo, texto, arquivo } = achar('noticias', d.id), v = { titulo, texto, arquivo }; if (await apagar('noticias', id)) toast('Notícia apagada.', { nome: 'Desfazer', faz: () => criar('noticias', v) }); },
});
// Só esconde e mostra as linhas. Redesenhar a cada letra atrapalha o teclado do celular
ESCRITAS.busca = e => { Cli.busca = e.value; let n = 0; for (const x of S.pacientes) { const b = document.getElementById('pc-' + x.id); if (b) { b.hidden = !combina(x); n += !b.hidden; } } $('#ninguem').hidden = n > 0; };
ESCRITAS.previa = e => { const f = new FormData(e.form), c = achar('consultas', Janela.arg.id); $('#previa').innerHTML = previaConsulta({ pac: c?.pac || f.get('pac'), proc: f.get('proc').trim(), data: f.get('data'), hora: f.get('hora') }); };

// ---------- Arquivos escolhidos ----------
TROCAS.receitaArquivo = async (d, e) => {
  const f = e.files[0]; if (!f) return; const arg = Janela.arg; jerro('');
  const trocar1 = `<label class="b s" for="rf" style="display:flex;width:fit-content;margin-top:12px">Trocar arquivo<input class="vh" id="rf" type="file" accept="image/*,application/pdf" data-c="receitaArquivo"></label>`;
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
    if (f.size > 20 * 1048576) return jerro('Este PDF tem mais de 20 MB. Escolha um menor.');
    if (!f.size) return jerro('Este PDF está vazio. Escolha outro.');
    const ass = await temAssinatura(f); Object.assign(arg, { blob: f.type === 'application/pdf' ? f : new Blob([f], { type: 'application/pdf' }), tipo: 'pdf', assinado: ass });
    $('#rprev').innerHTML = `<div class="vz" style="padding:22px">${ic('file-text')}<b style="overflow-wrap:anywhere">${esc(f.name)}</b><p>${ass ? 'Tem assinatura digital. O arquivo vai inteiro, sem mudar nada.' : 'Não achei assinatura digital neste PDF. A farmácia pode recusar para antibiótico e remédio controlado.'}</p></div>${trocar1}`;
  } else try {
    const b = await reduzir(f); Object.assign(arg, { blob: b, tipo: 'foto', assinado: false });
    $('#rprev').innerHTML = `<div class="vw" style="max-height:46vh"><img src="${URL.createObjectURL(b)}" alt="Prévia da receita"></div><p class="sm soft" style="margin-top:8px">Dá para ler tudo? Se não der, tire outra foto.</p>${trocar1}`;
  } catch { jerro('Não consegui abrir essa foto. Tente JPG ou PNG.'); }
};
TROCAS.noticiaFoto = async (d, e) => { const f = e.files[0]; if (!f) return; try { const b = await reduzir(f, 1400, .84); Janela.arg.blob = b; jerro(''); $('#nprev').innerHTML = `<img src="${URL.createObjectURL(b)}" alt="Prévia da foto">`; } catch { jerro('Não consegui abrir essa foto. Tente JPG ou PNG.'); } };

// ---------- Formulários ----------
const txt = (f, k) => String(f.get(k) || '').trim();
Object.assign(ENVIOS, {
  senha: async f => {
    const email = txt(f, 'email').toLowerCase(), { error } = await sb.auth.signInWithPassword({ email, password: String(f.get('senha') || '') }), campo = $('#senha');
    if (error) { if (campo) campo.value = ''; if (/invalid/i.test(error.message)) return erroLogin('E-mail ou senha errados.'); throw error; }
    if (!(await rpc('ic_quem_sou')).equipe) { await sb.auth.signOut({ scope: 'local' }); return erroLogin('Esta conta ainda não foi liberada. No Supabase, rode o arquivo 2-conta-da-clinica.sql com este e-mail.'); }
    lsSet('ic-clinica-conta', email); Cli.trocarConta = false; Cli.dentro = true; if (await abrirDados()) copiaDoDia(); scrollTo(0, 0);
  },
  paciente: async f => {
    const id = Janela.arg.id, nome = txt(f, 'nome'), tel = txt(f, 'tel');
    if (tel && !telOk(tel)) return jerro('Confira o WhatsApp: DDD e número, só do Brasil.');
    if (!id && S.pacientes.some(p => norm(p.nome) === norm(nome))) return jerro('Já existe um paciente com este nome. Se for outra pessoa, ponha mais um sobrenome.');
    if (id) { fechar(); if (await mudar('pacientes', id, { nome, tel })) toast('Salvo.'); return; }
    const novo = await criar('pacientes', { nome, tel }); if (!novo) return;
    fechar(); Object.assign(Cli, { aba: 'pacientes', busca: '', pac: novo, aberto: true }); pintar(); scrollTo(0, 0); toast('Paciente criado. Mande o código para ele.');
  },
  consulta: async f => { const c = achar('consultas', Janela.arg.id), v = { proc: txt(f, 'proc'), data: f.get('data'), hora: f.get('hora'), obs: txt(f, 'obs') }; if (!/^20\d\d-\d\d-\d\d$/.test(v.data)) return jerro('Confira o ano da data.');
    const pac = c?.pac || f.get('pac'), choque = ativas().find(x => x.id !== c?.id && x.data === v.data && x.hora === v.hora); if (choque && Janela.arg.choque !== v.data + v.hora) { Janela.arg.choque = v.data + v.hora; return jerro(`${P(choque.pac).nome} já está neste horário. Se for isso mesmo, toque de novo.`); }
    fechar(); if (c) { const mudou = c.data !== v.data || c.hora !== v.hora; if (await mudar('consultas', c.id, { ...v, ...(mudou ? { confirmou: null, remarcar: null, avisados: {}, avisosVistos: {} } : {}) }, () => umaLinha(sb.from(TABELAS.consultas).update(v).eq('id', c.id)))) toast(mudou ? 'Data nova salva. Os avisos recomeçam.' : 'Salvo.'); }
    else if (await criar('consultas', { ...v, pac })) toast(v.data < hoje() ? 'Salva. Agora confirme se a pessoa veio.' : `Marcada. Já aparece no app de ${primeiro(P(pac).nome)}.`); },
  receita: async f => { const a = Janela.arg; if (!a.blob) return jerro('Escolha a foto ou o PDF da receita.'); const b = $('#jok'); b.textContent = 'Enviando'; let arquivo; try { arquivo = await guardarArquivo('ic-receitas', a.pac, a.blob); } catch (e) { b.textContent = 'Conferi, enviar'; return jerro(semRede(e) ? motivo(e) : 'Não consegui enviar o arquivo. Tente de novo.'); } fechar(); if (await criar('receitas', { pac: a.pac, titulo: txt(f, 'titulo'), tipo: a.tipo, assinado: a.assinado, arquivo })) toast(`Receita enviada para ${primeiro(P(a.pac).nome)}.`); },
  cancelarReceita: async f => { const id = Janela.arg.id, motivo = txt(f, 'motivo'); fechar(); if (await mudar('receitas', id, { cancelada: { ts: Date.now(), motivo } }, () => rpc('ic_cancelar_receita', { p_receita: id, p_motivo: motivo }))) toast('Receita cancelada. O paciente não vê mais.'); },
  cuidado: async f => { const id = Janela.arg.id, v = { nome: txt(f, 'nome'), cuidados: txt(f, 'cuidados') }; if (S.procedimentos.some(p => p.id !== id && norm(p.nome) === norm(v.nome))) return jerro('Este procedimento já existe.'); fechar(); if (await (id ? mudar('procedimentos', id, v) : criar('procedimentos', v))) toast('Salvo.'); },
  noticia: async f => { const a = Janela.arg, n = achar('noticias', a.id), v = { titulo: txt(f, 'titulo'), texto: txt(f, 'texto') }; if (!a.blob && !n?.arquivo) return jerro('Escolha uma foto para a notícia.'); if (a.blob) { const b = $('#jok'); b.textContent = 'Enviando'; try { v.arquivo = await guardarArquivo('ic-noticias', 'fotos', a.blob); } catch { b.textContent = 'Tentar de novo'; return jerro('Não consegui enviar a foto. Tente de novo.'); } } fechar(); if (await (n ? mudar('noticias', n.id, v) : criar('noticias', v))) toast(n ? 'Notícia salva.' : 'Notícia publicada.'); },
});

// ---------- Entrar, sair e trancar ----------
const trancar = async aviso => { Cli.dentro = false; Cli.aberto = false; fecharDados(); fechar(); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); pintar(); scrollTo(0, 0); if (aviso) toast(aviso); };
const comecar = async () => {
  const { data } = await sb.auth.getSession();
  if (!data.session) { Cli.dentro = false; Banco.estado = 'fechado'; return pintar(); }
  Banco.estado = 'abrindo'; Cli.dentro = true; pintar();
  try { if ((await rpc('ic_quem_sou')).equipe) { if (await abrirDados()) copiaDoDia(); } else await trancar(); } catch (e) { Banco.estado = 'fora'; Banco.erro = motivo(e); pintar(); }
};
const depoisDePintar = () => {};
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && Cli.dentro) setTimeout(() => trancar('A entrada venceu. Digite a senha de novo.'), 0); });
// Computador esquecido aberto na recepção: tranca sozinho
let ultimoUso = Date.now(); for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { ultimoUso = Date.now(); }, { passive: true });
setInterval(() => { if (Cli.dentro && Date.now() - ultimoUso > CFG.sairDepoisDe * 60000) trancar('Tranquei o app porque ficou parado. Digite a senha de novo.'); }, 30000);
