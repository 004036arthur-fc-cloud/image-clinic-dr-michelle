-- Image Clinic: receitas, consultas e notícias. Rode uma vez no SQL Editor do Supabase.
-- Tudo aqui começa com "ic_", então não mexe nas tabelas do app antigo de remédios.
-- Regra de ouro: ninguém lê nem grava nada que não esteja liberado neste arquivo.
begin;

create extension if not exists pgcrypto with schema extensions;
create schema ic_interno;                           -- a parte escondida: a API não chega aqui
revoke all on schema ic_interno from public, anon, authenticated;

-- ---------- Tabelas ----------
create table public.ic_equipe (                     -- quem pode usar o app da clínica
  user_id uuid primary key references auth.users on delete cascade,
  nome text not null default 'Clínica' check (length(nome) between 1 and 80),
  ativo boolean not null default true
);
create table public.ic_pacientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users on delete set null,
  nome text not null check (length(btrim(nome)) between 1 and 80),
  tel text not null default '' check (length(tel) <= 20),
  email text,
  criou timestamptz,                                -- quando criou a conta atual
  desde timestamptz,                                -- primeira conta: começo da lista de últimas consultas
  termo text,                                       -- versão do aviso de privacidade que aceitou
  ts timestamptz not null default now()
);
create table public.ic_convites (                   -- o código que a clínica entrega; só a equipe vê
  paciente uuid primary key references public.ic_pacientes on delete cascade,
  codigo text not null unique,
  expira_em timestamptz not null
);
create table public.ic_receitas (                   -- não existe permissão de mudar nem de apagar
  id uuid primary key default gen_random_uuid(),
  pac uuid not null references public.ic_pacientes on delete restrict,
  titulo text not null check (length(btrim(titulo)) between 1 and 60),
  tipo text not null check (tipo in ('foto','pdf')),
  assinado boolean not null default false,
  arquivo text not null unique check (arquivo like pac::text || '/%' and length(arquivo) <= 200),
  ts timestamptz not null default now(),
  vista timestamptz,
  cancelada_em timestamptz,
  cancelada_motivo text check (length(cancelada_motivo) <= 80)
);
create index on public.ic_receitas (pac);
create table public.ic_consultas (
  id uuid primary key default gen_random_uuid(),
  pac uuid not null references public.ic_pacientes on delete restrict,
  proc text not null check (length(btrim(proc)) between 1 and 60),
  data date not null check (data between '2020-01-01' and '2099-12-31'),
  hora time not null,
  obs text not null default '' check (length(obs) <= 140),
  status text not null default 'marcada' check (status in ('marcada','veio','faltou','cancelada')),
  confirmou timestamptz,
  remarcar timestamptz,
  avisados jsonb not null default '{}',             -- WhatsApp que a clínica já mandou, por etapa
  avisos_vistos jsonb not null default '{}',        -- avisos que o paciente já fechou
  avisos_push jsonb not null default '{}',          -- notificações que já saíram
  ts timestamptz not null default now()
);
create index on public.ic_consultas (pac);
create index on public.ic_consultas (data) where status = 'marcada';
create table public.ic_procedimentos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) between 1 and 60),
  cuidados text not null default '' check (length(cuidados) <= 900)
);
create unique index on public.ic_procedimentos (lower(btrim(nome)));
create table public.ic_noticias (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(btrim(titulo)) between 1 and 110),
  texto text not null check (length(btrim(texto)) between 1 and 6000),
  arquivo text not null check (length(arquivo) <= 200),
  ts timestamptz not null default now()
);
create table public.ic_aparelhos (                  -- celulares que aceitaram notificação
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endereco text not null unique check (endereco like 'https://%' and length(endereco) <= 1000),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 16 and 40),
  ts timestamptz not null default now()
);
create index on public.ic_aparelhos (user_id);
create table ic_interno.tentativas (user_id uuid not null, quando timestamptz not null default now());
create table ic_interno.registro (                  -- quem mexeu no quê, e quando
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(), quem uuid, tabela text, acao text, linha text, detalhe text
);
create table ic_interno.avisos (                    -- segredos das notificações, criados sozinhos no servidor
  unico boolean primary key default true check (unico),
  segredo text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  publica text, privada text,
  funcao text                                       -- endereço da função que envia
);
insert into ic_interno.avisos default values;

-- ---------- Quem é quem ----------
create function ic_interno.eh_equipe() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ic_equipe where user_id = (select auth.uid()) and ativo)
$$;
create function ic_interno.meu_paciente() returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.ic_pacientes where user_id = (select auth.uid())
$$;
create function ic_interno.meu_comeco() returns date language sql stable security definer set search_path = '' as $$
  select (desde at time zone 'America/Sao_Paulo')::date from public.ic_pacientes where user_id = (select auth.uid())
$$;
create function ic_interno.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- ---------- Permissões: primeiro fecha tudo, depois abre só o necessário ----------
do $$ declare t text; begin
  foreach t in array array['ic_equipe','ic_pacientes','ic_convites','ic_receitas','ic_consultas','ic_procedimentos','ic_noticias','ic_aparelhos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;

grant select on public.ic_equipe, public.ic_pacientes, public.ic_convites, public.ic_receitas, public.ic_consultas, public.ic_procedimentos, public.ic_noticias to authenticated;
grant insert (nome, tel), update (nome, tel) on public.ic_pacientes to authenticated;
grant insert (pac, titulo, tipo, assinado, arquivo) on public.ic_receitas to authenticated;
grant insert (pac, proc, data, hora, obs), update (proc, data, hora, obs, status, avisados) on public.ic_consultas to authenticated;
grant insert (nome, cuidados), update (nome, cuidados), delete on public.ic_procedimentos to authenticated;
grant insert (titulo, texto, arquivo), update (titulo, texto, arquivo), delete on public.ic_noticias to authenticated;

create policy "equipe: vê a si mesma" on public.ic_equipe for select to authenticated using (user_id = (select auth.uid()));
create policy "pacientes: ver" on public.ic_pacientes for select to authenticated using ((select ic_interno.eh_equipe()) or user_id = (select auth.uid()));
create policy "pacientes: equipe cria" on public.ic_pacientes for insert to authenticated with check ((select ic_interno.eh_equipe()));
create policy "pacientes: equipe muda" on public.ic_pacientes for update to authenticated using ((select ic_interno.eh_equipe())) with check ((select ic_interno.eh_equipe()));
create policy "convites: só a equipe" on public.ic_convites for select to authenticated using ((select ic_interno.eh_equipe()));
create policy "receitas: ver" on public.ic_receitas for select to authenticated using ((select ic_interno.eh_equipe()) or (pac = (select ic_interno.meu_paciente()) and cancelada_em is null));
create policy "receitas: equipe envia" on public.ic_receitas for insert to authenticated with check ((select ic_interno.eh_equipe()));
create policy "consultas: ver" on public.ic_consultas for select to authenticated using ((select ic_interno.eh_equipe())
  or (pac = (select ic_interno.meu_paciente()) and (status = 'marcada' or (status = 'veio' and data >= (select ic_interno.meu_comeco())))));
create policy "consultas: equipe marca" on public.ic_consultas for insert to authenticated with check ((select ic_interno.eh_equipe()));
create policy "consultas: equipe muda" on public.ic_consultas for update to authenticated using ((select ic_interno.eh_equipe())) with check ((select ic_interno.eh_equipe()));
do $$ declare t text; begin
  foreach t in array array['ic_procedimentos','ic_noticias'] loop
    execute format('create policy "ver" on public.%I for select to authenticated using ((select ic_interno.eh_equipe()) or (select ic_interno.meu_paciente()) is not null)', t);
    execute format('create policy "equipe cria" on public.%I for insert to authenticated with check ((select ic_interno.eh_equipe()))', t);
    execute format('create policy "equipe muda" on public.%I for update to authenticated using ((select ic_interno.eh_equipe())) with check ((select ic_interno.eh_equipe()))', t);
    execute format('create policy "equipe apaga" on public.%I for delete to authenticated using ((select ic_interno.eh_equipe()))', t);
  end loop; end $$;

-- ---------- Arquivos: receitas são privadas; fotos das notícias são públicas ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('ic-receitas', 'ic-receitas', false, 20971520, array['image/jpeg','application/pdf']),
  ('ic-noticias', 'ic-noticias', true, 5242880, array['image/jpeg']);
-- Só existe permissão de enviar e de ver. Trocar ou apagar um arquivo de receita não é possível pelo app.
create policy "ic receitas: equipe envia" on storage.objects for insert to authenticated with check (bucket_id = 'ic-receitas' and (select ic_interno.eh_equipe()));
create policy "ic receitas: ver" on storage.objects for select to authenticated using (bucket_id = 'ic-receitas'
  and ((select ic_interno.eh_equipe()) or exists (select 1 from public.ic_receitas r where r.arquivo = storage.objects.name)));
create policy "ic noticias: equipe envia" on storage.objects for insert to authenticated with check (bucket_id = 'ic-noticias' and (select ic_interno.eh_equipe()));

-- ---------- Coisas que acontecem sozinhas ----------
create function ic_interno.gerar_codigo(p_paciente uuid) returns text language plpgsql security definer set search_path = '' as $$
declare abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea; cod text; ini text; i int;
begin
  select rpad(left(regexp_replace(upper(translate(lower(split_part(btrim(nome), ' ', 1)), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')), '[^A-Z]', '', 'g'), 3), 3, 'X') into ini from public.ic_pacientes where id = p_paciente;
  loop
    b := extensions.gen_random_bytes(6); cod := ini || '-';
    for i in 0..5 loop cod := cod || substr(abc, 1 + get_byte(b, i) % 32, 1); end loop;   -- 32 letras: sem repetição viciada
    begin
      insert into public.ic_convites (paciente, codigo, expira_em) values (p_paciente, cod, now() + interval '30 days')
        on conflict (paciente) do update set codigo = excluded.codigo, expira_em = excluded.expira_em;
      return cod;
    exception when unique_violation then null;      -- código repetido: sorteia outro
    end;
  end loop;
end $$;
create function ic_interno.paciente_novo() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform ic_interno.gerar_codigo(new.id); return new; end $$;
create trigger codigo after insert on public.ic_pacientes for each row execute function ic_interno.paciente_novo();

-- Mudou a data ou a hora: confirmação e avisos começam de novo
create function ic_interno.consulta_mudou() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.data <> old.data or new.hora <> old.hora then
    new.confirmou := null; new.remarcar := null; new.avisados := '{}'; new.avisos_vistos := '{}'; new.avisos_push := '{}';
  end if;
  return new;
end $$;
create trigger recomecar before update on public.ic_consultas for each row execute function ic_interno.consulta_mudou();

create function ic_interno.anotar() returns trigger language plpgsql security definer set search_path = '' as $$
declare n jsonb := to_jsonb(new); o jsonb := to_jsonb(old); campos text;
begin
  if tg_op = 'UPDATE' then select string_agg(k, ', ' order by k) into campos from jsonb_object_keys(n) k where n->k is distinct from o->k; end if;
  insert into ic_interno.registro (quem, tabela, acao, linha, detalhe) values (auth.uid(), tg_table_name, tg_op, coalesce(n->>'id', o->>'id', n->>'user_id', o->>'user_id'), campos);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['ic_equipe','ic_pacientes','ic_receitas','ic_consultas','ic_procedimentos','ic_noticias'] loop
    execute format('create trigger anotar after insert or update or delete on public.%I for each row execute function ic_interno.anotar()', t);
  end loop; end $$;

-- ---------- O que o site pode pedir ----------
create function public.ic_quem_sou() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('equipe', ic_interno.eh_equipe(), 'paciente', ic_interno.meu_paciente())
$$;

-- Paciente usa o código da clínica. Devolve falso (e não erro) quando o código não serve, para a tentativa ficar contada
create function public.ic_usar_codigo(p_codigo text, p_termo text) returns boolean language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); alvo uuid; limpo text := regexp_replace(upper(coalesce(p_codigo, '')), '[^A-Z0-9]', '', 'g');
begin
  if eu is null then raise exception 'sem_acesso'; end if;
  if exists (select 1 from public.ic_equipe where user_id = eu) or ic_interno.meu_paciente() is not null then raise exception 'conta_ja_usada'; end if;
  perform pg_advisory_xact_lock(hashtext(eu::text));
  if (select count(*) from ic_interno.tentativas where user_id = eu and quando > now() - interval '1 hour') >= 5 then raise exception 'muitas_tentativas'; end if;
  insert into ic_interno.tentativas (user_id) values (eu);
  delete from public.ic_convites where replace(codigo, '-', '') = limpo and expira_em > now() returning paciente into alvo;
  if alvo is null then return false; end if;
  update public.ic_pacientes set user_id = eu, email = (select u.email from auth.users u where u.id = eu), criou = now(), desde = coalesce(desde, now()), termo = left(p_termo, 20)
    where id = alvo and user_id is null;
  if not found then return false; end if;
  return true;
end $$;

-- Equipe: gera outro código. Se a pessoa já tinha conta, a conta antiga deixa de valer
create function public.ic_novo_codigo(p_paciente uuid) returns text language plpgsql security definer set search_path = '' as $$
declare antigo uuid;
begin
  if not ic_interno.eh_equipe() then raise exception 'sem_acesso'; end if;
  select user_id into antigo from public.ic_pacientes where id = p_paciente for update;
  if not found then raise exception 'nao_encontrado'; end if;
  update public.ic_pacientes set user_id = null, email = null, criou = null where id = p_paciente;
  if antigo is not null and not exists (select 1 from public.ic_equipe where user_id = antigo) then delete from auth.users where id = antigo; end if;
  return ic_interno.gerar_codigo(p_paciente);
end $$;

create function public.ic_cancelar_receita(p_receita uuid, p_motivo text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not ic_interno.eh_equipe() then raise exception 'sem_acesso'; end if;
  if length(btrim(coalesce(p_motivo, ''))) = 0 then raise exception 'sem_motivo'; end if;
  update public.ic_receitas set cancelada_em = now(), cancelada_motivo = left(btrim(p_motivo), 80) where id = p_receita and cancelada_em is null;
  if not found then raise exception 'nao_encontrado'; end if;
end $$;

-- Paciente: só mexe no que é dele, e só nestas ações
create function public.ic_receita_vista(p_receita uuid) returns void language sql security definer set search_path = '' as $$
  update public.ic_receitas set vista = now() where id = p_receita and pac = ic_interno.meu_paciente() and vista is null and cancelada_em is null
$$;
create function public.ic_responder_consulta(p_consulta uuid, p_resposta text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_resposta not in ('confirmar', 'remarcar') then raise exception 'resposta_invalida'; end if;
  update public.ic_consultas set confirmou = case when p_resposta = 'confirmar' then now() end, remarcar = case when p_resposta = 'remarcar' then now() end
    where id = p_consulta and pac = ic_interno.meu_paciente() and status = 'marcada' and data >= ic_interno.hoje();
  if not found then raise exception 'nao_encontrado'; end if;
end $$;
create function public.ic_aviso_visto(p_consulta uuid, p_etapa text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_etapa not in ('mes', 'sem', 'dia', 'hoje') then raise exception 'etapa_invalida'; end if;
  update public.ic_consultas set avisos_vistos = avisos_vistos || jsonb_build_object(p_etapa, now()) where id = p_consulta and pac = ic_interno.meu_paciente() and status = 'marcada';
end $$;

-- Direitos do paciente (LGPD): baixar os dados e apagar a conta
create function public.ic_meus_dados() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'paciente', (select to_jsonb(p) - 'user_id' from public.ic_pacientes p where p.id = ic_interno.meu_paciente()),
    'receitas', (select jsonb_agg(jsonb_build_object('nome', r.titulo, 'enviada_em', r.ts, 'tipo', r.tipo) order by r.ts) from public.ic_receitas r where r.pac = ic_interno.meu_paciente() and r.cancelada_em is null),
    'consultas', (select jsonb_agg(jsonb_build_object('procedimento', c.proc, 'data', c.data, 'hora', c.hora, 'situacao', c.status) order by c.data) from public.ic_consultas c where c.pac = ic_interno.meu_paciente()))
$$;
create function public.ic_apagar_conta() returns void language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid();
begin
  if ic_interno.meu_paciente() is null or exists (select 1 from public.ic_equipe where user_id = eu) then raise exception 'sem_acesso'; end if;
  update public.ic_pacientes set user_id = null, email = null, criou = null, termo = null where user_id = eu;
  delete from auth.users where id = eu;             -- leva junto o login e os celulares cadastrados
end $$;

-- ---------- Notificações no celular ----------
create function public.ic_chave_avisos() returns text language sql stable security definer set search_path = '' as $$
  select publica from ic_interno.avisos where ic_interno.meu_paciente() is not null
$$;
create function public.ic_ligar_avisos(p_endereco text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if ic_interno.meu_paciente() is null then raise exception 'sem_acesso'; end if;
  insert into public.ic_aparelhos (user_id, endereco, p256dh, auth) values (auth.uid(), p_endereco, p_p256dh, p_auth)
    on conflict (endereco) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, ts = now();
  delete from public.ic_aparelhos where user_id = auth.uid() and id not in (select id from public.ic_aparelhos where user_id = auth.uid() order by ts desc limit 5);
end $$;
create function public.ic_desligar_avisos(p_endereco text) returns void language sql security definer set search_path = '' as $$
  delete from public.ic_aparelhos where endereco = p_endereco and user_id = auth.uid()
$$;
-- As três funções abaixo só respondem a quem sabe o segredo, que nunca sai do servidor
create function ic_interno.segredo_ok(p text) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not exists (select 1 from ic_interno.avisos where extensions.digest(segredo, 'sha256') = extensions.digest(coalesce(p, ''), 'sha256')) then raise exception 'sem_acesso'; end if; end $$;
create function public.ic_avisos_lote(p_segredo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare h date := ic_interno.hoje();
begin
  perform ic_interno.segredo_ok(p_segredo);
  return (select jsonb_build_object('publica', a.publica, 'privada', a.privada, 'hoje', h, 'itens', coalesce((
    select jsonb_agg(jsonb_build_object('consulta', x.id, 'etapa', x.etapa, 'proc', x.proc, 'data', x.data, 'hora', to_char(x.hora, 'HH24:MI'), 'aparelhos', x.aps))
    from (select c.id, c.proc, c.data, c.hora, e.etapa,
        (select jsonb_agg(jsonb_build_object('id', d.id, 'endereco', d.endereco, 'p256dh', d.p256dh, 'auth', d.auth)) from public.ic_aparelhos d where d.user_id = p.user_id) as aps
      from public.ic_consultas c join public.ic_pacientes p on p.id = c.pac
      cross join lateral (select case when c.data - h = 1 then 'dia' when c.data - h between 2 and 7 then 'sem' when c.data - h > 7 and h >= (c.data - interval '1 month')::date then 'mes' end as etapa) e
      where c.status = 'marcada' and c.remarcar is null and e.etapa is not null and not c.avisos_push ? e.etapa
      order by c.data limit 200) x where x.aps is not null), '[]'::jsonb)) from ic_interno.avisos a);
end $$;
create function public.ic_avisos_chaves(p_segredo text, p_publica text, p_privada text) returns void language plpgsql security definer set search_path = '' as $$
begin perform ic_interno.segredo_ok(p_segredo); update ic_interno.avisos set publica = p_publica, privada = p_privada where publica is null; end $$;
create function public.ic_avisos_feito(p_segredo text, p_consulta uuid, p_etapa text, p_saiu boolean, p_mortos uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform ic_interno.segredo_ok(p_segredo);
  if p_saiu then update public.ic_consultas set avisos_push = avisos_push || jsonb_build_object(p_etapa, now()) where id = p_consulta; end if;
  delete from public.ic_aparelhos where id = any(p_mortos);   -- celular que desinstalou o app
end $$;

-- ---------- Quem pode chamar cada função ----------
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname like 'ic\_%') or n.nspname = 'ic_interno' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop; end $$;
grant usage on schema ic_interno to authenticated;
grant execute on function ic_interno.eh_equipe(), ic_interno.meu_paciente(), ic_interno.meu_comeco() to authenticated;
grant execute on function public.ic_quem_sou(), public.ic_usar_codigo(text, text), public.ic_novo_codigo(uuid), public.ic_cancelar_receita(uuid, text), public.ic_receita_vista(uuid),
  public.ic_responder_consulta(uuid, text), public.ic_aviso_visto(uuid, text), public.ic_meus_dados(), public.ic_apagar_conta(), public.ic_chave_avisos(),
  public.ic_ligar_avisos(text, text, text), public.ic_desligar_avisos(text) to authenticated;
grant execute on function public.ic_avisos_lote(text), public.ic_avisos_chaves(text, text, text), public.ic_avisos_feito(text, uuid, text, boolean, uuid[]) to anon;

-- O que muda em um app aparece no outro na hora (as mesmas regras de acesso valem aqui)
alter publication supabase_realtime add table public.ic_pacientes, public.ic_receitas, public.ic_consultas, public.ic_procedimentos, public.ic_noticias;

commit;
