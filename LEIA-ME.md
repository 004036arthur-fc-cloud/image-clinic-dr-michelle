# Image Clinic: receitas e consultas (app da clínica)

Site da equipe: pacientes, receitas, agenda, avisos e notícias. Funciona junto com o app do paciente (repositório **image-clinic-clientes**).

> **Nunca coloque aqui** dados de pacientes, senhas ou a chave secreta do Supabase. Este repositório é público.

## O servidor (Supabase, em São Paulo)
O banco já está montado no projeto **image clinic sao paulo**: tabelas, regras de acesso, função `ic-avisos` e o aviso diário das 9h. Se um dia precisar montar de novo em outro projeto, rode na ordem os arquivos da pasta `supabase/`.

Falta fazer:
1. **Conta da clínica:** em **Authentication > Users > Add user**, ponha o e-mail da clínica e uma senha longa (12 letras ou mais). Marque **Auto Confirm User**.
2. **Liberar a conta:** no **SQL Editor**, troque o e-mail em `supabase/2-conta-da-clinica.sql` e rode. Tem que aparecer 1 linha.
3. **E-mail do paciente (antes de pacientes de verdade):**
   - Em **Authentication > Emails > SMTP Settings**, ligue um serviço de envio de e-mails. Sem isso o Supabase só manda e-mail para quem é da equipe do projeto.
   - Nos modelos **Magic link** e **Confirm signup**, troque o texto por: `Seu código da Image Clinic: {{ .Token }}`
   - Em **Sign In / Providers > Email**, ligue **Confirm email**.
   - No app do paciente, em `config.js`, troque `email: false` por `email: true` e `teste: true` por `teste: false`.

Para testar antes do passo 3, deixe **Confirm email** desligado.

## Cópia de segurança
Na aba **Hoje**, em um computador, o app pergunta uma vez se aquele é o computador da clínica. Se for, ele baixa um arquivo `.zip` sozinho na primeira entrada de cada dia, na pasta Downloads.
- **Uma vez por mês** vem a cópia **completa**. Nos outros dias vêm todos os dados e só as fotos e PDFs novos. Guarde a última completa e as diárias feitas depois dela.
- O arquivo **tem dados de saúde**. O computador precisa ter senha, e o arquivo não deve ir por e-mail nem WhatsApp.
- Uma cópia que fica só no mesmo computador se perde com ele. Passe de vez em quando para um HD externo guardado na clínica.
- Para devolver os dados ao app: `supabase/4-restaurar.sql`. As fotos e PDFs precisam ser reenviados em **Storage**, um trabalho manual.

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `clinica.js` | As telas deste app |
| `copia.js` | A cópia de segurança |
| `config.js` | Endereço do servidor e opções |
| `comum.js`, `servidor.js`, `instalar.js`, `inicio.js`, `estilo.css` | Iguais nos dois sites. Mudou em um, copie para o outro |
| `supabase/` | Banco, regras de quem vê o quê e notificações |

## Antes do primeiro paciente de verdade
- [ ] Fazer o passo 3
- [ ] Um advogado revisar `privacidade.html` do app do paciente (LGPD)
- [ ] Um programador revisar a segurança
- [ ] Ligar a cópia de segurança no computador da clínica. No plano grátis o Supabase não faz nenhuma, e ainda pausa o app depois de uma semana quase sem uso
- [ ] A Dra. Michelle aprovar os textos de cuidados
