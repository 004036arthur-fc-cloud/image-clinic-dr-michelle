-- Devolve ao app o que está em uma cópia de segurança. Só acrescenta o que falta: não apaga nem troca nada que já existe.
-- 1. Abra o dados.json da cópia MAIS NOVA, copie tudo e cole no lugar de COLE_AQUI, entre os dois $copia$.
-- 2. Rode no SQL Editor. O resultado mostra quantas linhas voltaram.
-- 3. Fotos e PDFs: a lista "arquivos" do dados.json diz em que endereço cada um precisa ser enviado de volta, em Storage.
-- Paciente que perdeu a conta de entrada volta sem ela, e o app da clínica gera um código novo para ele.
with copia as (select $copia$COLE_AQUI$copia$::jsonb as d),
p as (insert into public.ic_pacientes (id, user_id, nome, tel, email, criou, desde, termo, ts)
  select x.id, u.id, x.nome, x.tel, case when u.id is not null then x.email end, case when u.id is not null then x.criou end, x.desde, x.termo, x.ts
  from copia, jsonb_populate_recordset(null::public.ic_pacientes, d->'pacientes') x left join auth.users u on u.id = x.user_id on conflict do nothing returning 1),
r as (insert into public.ic_receitas select x.* from copia, jsonb_populate_recordset(null::public.ic_receitas, d->'receitas') x on conflict do nothing returning 1),
c as (insert into public.ic_consultas select x.* from copia, jsonb_populate_recordset(null::public.ic_consultas, d->'consultas') x on conflict do nothing returning 1),
q as (insert into public.ic_procedimentos select x.* from copia, jsonb_populate_recordset(null::public.ic_procedimentos, d->'procedimentos') x on conflict do nothing returning 1),
n as (insert into public.ic_noticias select x.* from copia, jsonb_populate_recordset(null::public.ic_noticias, d->'noticias') x on conflict do nothing returning 1)
select (select count(*) from p) as pacientes, (select count(*) from r) as receitas, (select count(*) from c) as consultas, (select count(*) from q) as procedimentos, (select count(*) from n) as noticias;
