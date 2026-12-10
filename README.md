# Image Clinic: app da doutora

Site da Dra. Michelle e da atendente: mensagens dos pacientes, rotinas, receita em PDF e catálogo de produtos.
Funciona junto com o repositório **image-clinic-clientes**. A pasta `supabase` monta o banco de dados que os dois usam.

> Versão de teste. **Nunca coloque aqui** dados de pacientes, senhas ou a chave secreta do Supabase.

## Colocar no ar (GitHub Pages)
1. Envie todos os arquivos desta pasta para a raiz do repositório (o `index.html` precisa ficar na raiz).
2. No repositório: **Settings > Pages**. Em Branch, escolha **main** e **/ (root)** e clique em **Save**.
3. Em uns 2 minutos o site abre em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## Banco de dados (Supabase)
- **Projeto novo:** no SQL Editor, rode `supabase/montar-banco.sql` uma vez.
- **Banco montado antes de 8/12/2026:** rode `supabase/atualizar-receita.sql`.
- **Conta da doutora:** em Authentication > Users > Add user, ela cria o e-mail e a senha. Depois rode `supabase/1_dar_acesso_a_doutora.sql` com o e-mail dela.
- **Login:** em Authentication > URL Configuration, coloque o endereço deste site em **Redirect URLs**. Em Multi-Factor, deixe TOTP ligado.
- **Cadastro sem e-mail (testes):** em Sign In / Providers > Email, desligue **Confirm email**. Ligue de novo antes de pacientes de verdade.

No primeiro acesso, o site pede o Google Authenticator no celular da doutora.

## O que tem aqui
| Arquivo | Para que serve |
|---|---|
| `index.html` e `app.js` | As telas do app |
| `config.js` | Endereço do servidor |
| `receita.js` e `pdf/` | Leem a receita em PDF no próprio aparelho (o PDF não é enviado) |
| `catalogo.js` | 2.542 produtos e remédios para a busca. Conferir doses no rótulo |
| `supabase/` | Banco de dados, regras de quem vê o quê e dados inventados para teste |
| `manifest.webmanifest`, `sw.js`, `instalar.js`, `icone/` | Deixam instalar no celular como app |

## Antes do primeiro paciente de verdade
- [ ] Um programador revisar a segurança
- [ ] Um advogado revisar o aviso de privacidade e a LGPD
- [ ] Plano pago do Supabase (o grátis pausa sozinho e não faz cópia de segurança)
- [ ] A Dra. Michelle aprovar os textos de saúde
- [ ] Ligar **Confirm email** e trocar `email:false` por `email:true` no app do paciente
