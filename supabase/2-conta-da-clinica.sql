-- Rode DEPOIS de criar a conta da clínica em Authentication > Users > Add user (marque "Auto Confirm User").
-- Troque o e-mail abaixo pelo mesmo e-mail que você usou lá. O resultado precisa mostrar 1 linha.
insert into public.ic_equipe (user_id, nome)
select id, 'Image Clinic' from auth.users where lower(email) = lower('TROQUE@PELO-EMAIL.COM')
on conflict (user_id) do update set ativo = true
returning nome, 'pronto: esta conta já entra no app da clínica' as resultado;
