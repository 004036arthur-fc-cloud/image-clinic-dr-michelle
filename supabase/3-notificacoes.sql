-- Rode DEPOIS de criar a função "ic-avisos" em Edge Functions (com "Verify JWT" desligado).
-- Todo dia, às 9h de Brasília, o servidor avisa quem tem consulta em 1 mês, 1 semana ou amanhã.
create extension if not exists pg_cron;
create extension if not exists pg_net;

update ic_interno.avisos set funcao = 'https://ehkhbjrdijzzrguvlrgm.supabase.co/functions/v1/ic-avisos';

create or replace function ic_interno.chamar_avisos() returns void language sql security definer set search_path = '' as $$
  select net.http_post(url := funcao, headers := jsonb_build_object('Content-Type', 'application/json', 'x-ic-segredo', segredo), body := '{}'::jsonb, timeout_milliseconds := 60000) from ic_interno.avisos where funcao is not null
$$;
revoke all on function ic_interno.chamar_avisos() from public, anon, authenticated;

select cron.schedule('ic-avisos', '0 12 * * *', 'select ic_interno.chamar_avisos()');   -- 12h UTC = 9h em Brasília
select ic_interno.chamar_avisos();                  -- roda uma vez agora, para criar as chaves
