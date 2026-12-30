// Função "ic-avisos" (Supabase > Edge Functions). Deixe "Verify JWT" DESLIGADO: ela confere um segredo próprio.
// Uma vez por dia o banco chama esta função, que manda as notificações de consulta para os celulares.
// Ela não tem acesso direto às tabelas: só às três funções "ic_avisos_..." e só com o segredo.

const BASE = Deno.env.get('SUPABASE_URL');
const CHAVE = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_ANON_KEY');
const CONTATO = 'https://www.instagram.com/michelledinizdermato/'; // o serviço de notificações pede um contato do dono

// ---------- Frase do aviso (igual à do app) ----------
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const artigo = (p) => { const x = norm(p).split(/\s+/)[0]; if (/^(plasma|sculptra|mapa)$/.test(x)) return 'um '; if (/[aeiou]s$/.test(x)) return ''; return /(a|ao|gem|ade|ise|^luz)$/.test(x) ? 'uma ' : 'um '; };
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const montar = (i, hoje) => {
  const n = Math.round((Date.parse(i.data) - Date.parse(hoje)) / 864e5), [, m, d] = i.data.split('-'), [h, min] = i.hora.split(':');
  const proc = /^[A-ZÀ-Ý][a-zà-ÿ]/.test(i.proc) ? i.proc[0].toLowerCase() + i.proc.slice(1) : i.proc;
  const dia = `${DIAS[new Date(i.data + 'T12:00:00Z').getUTCDay()]}`, hora = `às ${Number(h)}h${min === '00' ? '' : min}`;
  return {
    titulo: n === 1 ? 'É amanhã' : n === 7 ? 'Falta 1 semana' : i.etapa === 'mes' && n >= 28 ? 'Falta 1 mês' : `Faltam ${n} dias`,
    texto: `Você tem ${artigo(i.proc)}${proc} ${n === 1 ? `amanhã, ${dia}, ${d}/${m}` : `no dia ${d}/${m}, ${dia}`}, ${hora}.`,
    marca: i.consulta,
  };
};

// ---------- Notificação criptografada (padrões RFC 8291 e 8292) ----------
const te = new TextEncoder(), junta = (...p) => { const r = new Uint8Array(p.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of p) { r.set(x, o); o += x.length; } return r; };
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' }, ES = { name: 'ECDSA', namedCurve: 'P-256' };
const deriva = async (ikm, salt, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
export const cifrar = async (texto, p256dh, auth) => {
  const dele = deB64(p256dh), par = await crypto.subtle.generateKey(EC, true, ['deriveBits']), meu = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', dele, EC, false, []) }, par.privateKey, 256));
  const ikm = await deriva(comum, deB64(auth), junta(te.encode('WebPush: info\0'), dele, meu), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await deriva(ikm, salt, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await deriva(ikm, salt, te.encode('Content-Encoding: nonce\0'), 12);
  const corpo = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), junta(te.encode(texto), new Uint8Array([2])));
  return junta(salt, new Uint8Array([0, 0, 16, 0, meu.length]), meu, new Uint8Array(corpo));
};
export const novasChaves = async () => { const k = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']); return { publica: b64(await crypto.subtle.exportKey('raw', k.publicKey)), privada: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)) }; };
export const assinar = async (endereco, c) => {
  const k = await crypto.subtle.importKey('jwk', JSON.parse(c.privada), ES, false, ['sign']);
  const t = b64(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64(te.encode(JSON.stringify({ aud: new URL(endereco).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: CONTATO })));
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t)))}, k=${c.publica}`;
};
// Só manda para serviços de notificação conhecidos: um endereço inventado não vira pedido para qualquer site
const SERVICOS = /(^|\.)(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
export const servicoOk = (e) => { try { const u = new URL(e); return u.protocol === 'https:' && SERVICOS.test(u.hostname); } catch { return false; } };

const banco = async (nome, args) => {
  const r = await fetch(`${BASE}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
};

export const atender = async (req) => {
  const segredo = req.headers.get('x-ic-segredo') ?? '';
  if (req.method !== 'POST' || segredo.length < 32) return new Response('não', { status: 401 });
  let lote; try { lote = await banco('ic_avisos_lote', { p_segredo: segredo }); } catch { return new Response('não', { status: 401 }); }
  if (!lote.publica) { const c = await novasChaves(); await banco('ic_avisos_chaves', { p_segredo: segredo, p_publica: c.publica, p_privada: c.privada }); return Response.json({ chaves: 'criadas' }); }
  let enviados = 0, falhas = 0;
  for (const i of lote.itens) {
    const texto = JSON.stringify(montar(i, lote.hoje)), mortos = []; let saiu = false;
    await Promise.all(i.aparelhos.map(async (a) => {
      try {
        if (!servicoOk(a.endereco)) { mortos.push(a.id); return; }
        const r = await fetch(a.endereco, { method: 'POST', headers: { Authorization: await assinar(a.endereco, lote), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'normal' }, body: await cifrar(texto, a.p256dh, a.auth), redirect: 'error', signal: AbortSignal.timeout(10000) });
        if (r.ok) { saiu = true; enviados++; } else { falhas++; if (r.status === 404 || r.status === 410) mortos.push(a.id); }
      } catch { falhas++; }
    }));
    // Se não saiu para nenhum celular, tenta de novo amanhã
    await banco('ic_avisos_feito', { p_segredo: segredo, p_consulta: i.consulta, p_etapa: i.etapa, p_saiu: saiu, p_mortos: mortos });
  }
  return Response.json({ consultas: lote.itens.length, enviados, falhas });
};
Deno.serve(atender);
