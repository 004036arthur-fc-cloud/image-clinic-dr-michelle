# Image Clinic: receitas e consultas (app da clínica)

Site da equipe: pacientes, receitas, agenda, avisos e notícias. Funciona junto com o app do paciente (repositório **image-clinic-clientes**).

> **Nunca coloque aqui** dados de pacientes, senhas ou a chave secreta do Supabase. Este repositório é público.

## Ligar o servidor (Supabase), uma vez só
1. **Banco:** em **SQL Editor**, cole o arquivo `supabase/1-montar-banco.sql` inteiro e clique em **Run**. Ele não mexe no app antigo de remédios.
2. **Conta da clínica:** em **Authentication > Users > Add user**, ponha o e-mail da clínica e uma senha longa (12 letras ou mais). Marque **Auto Confirm User**.
3. **Liberar a conta:** no **SQL Editor**, troque o e-mail em `supabase/2-conta-da-clinica.sql` e rode. Tem que aparecer 1 linha.
4. **Notificações:** em **Edge Functions**, crie uma função chamada `ic-avisos`, cole `supabase/funcao-avisos/index.ts`, desligue **Verify JWT** e publique. Depois rode `supabase/3-notificacoes.sql` no SQL Editor.
5. **E-mail do paciente (antes de pacientes de verdade):**
   - Em **Authentication > Emails > SMTP Settings**, ligue um serviço de envio de e-mails. Sem isso o Supabase só manda e-mail para quem é da equipe do projeto.
   - Nos modelos **Magic link** e **Confirm signup**, troque o texto por: `Seu código da Image Clinic: {{ .Token }}`
   - Em **Sign In / Providers > Email**, ligue **Confirm email**.
   - No app do paciente, em `config.js`, troque `email: false` por `email: true` e `teste: true` por `teste: false`.

Para testar antes do passo 5, deixe **Confirm email** desligado.

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `clinica.js` | As telas deste app |
| `config.js` | Endereço do servidor e opções |
| `comum.js`, `servidor.js`, `instalar.js`, `inicio.js`, `estilo.css` | Iguais nos dois sites. Mudou em um, copie para o outro |
| `supabase/` | Banco, regras de quem vê o quê e notificações |

## Antes do primeiro paciente de verdade
- [ ] Fazer o passo 5
- [ ] Um advogado revisar `privacidade.html` do app do paciente (LGPD)
- [ ] Um programador revisar a segurança
- [ ] Plano pago do Supabase: o grátis pausa depois de uma semana parado e não faz cópia de segurança
- [ ] A Dra. Michelle aprovar os textos de cuidados
