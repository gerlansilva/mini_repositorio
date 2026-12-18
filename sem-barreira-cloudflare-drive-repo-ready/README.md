# Quero um PDF

Acervo de PDFs em Cloudflare Pages, com arquivos no Google Drive e catálogo em Cloudflare KV.

## Como cadastrar um livro

1. Abra `/admin.html` e entre com a senha administrativa.
2. Na primeira vez, se o painel mostrar o card de configuração do Drive, cole o Client ID e o Client Secret do Google Cloud e salve. Depois clique em **Autorizar Google** e aceite a permissão do Drive. Isso é feito uma única vez.
3. Abra **Novo livro**, preencha título, autores e ano, anexe o PDF (a capa é opcional) e clique em **Salvar livro**.
4. O livro aparece no site em instantes, sem deploy e sem GitHub.

O título é sugerido a partir do nome do arquivo PDF. Sem capa, o site exibe uma capa automática com o título.

## Como funciona

- **Arquivos:** enviados direto do navegador para as pastas do Google Drive usando um token de acesso de curta duração emitido pelo servidor.
- **Catálogo:** guardado no Cloudflare KV (binding `STATS`, chave `catalog:v2`). O site público lê `/api/catalog`; se a API falhar, usa `/data/catalogo.json` como reserva.
- **Configuração do Google:** se `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` não estiverem nas variáveis do Cloudflare, o próprio painel mostra um formulário para salvar Client ID e Client Secret no KV (chaves `secret:google-client-id` e `secret:google-client-secret`). Variáveis de ambiente têm prioridade sobre o KV.
- **Autorização do Google:** o refresh token fica no KV (chave `secret:google-refresh-token`) após o fluxo **Autorizar Google** no painel, ou pode ser fixado na variável `GOOGLE_REFRESH_TOKEN`.
- **Falhas:** se a gravação do catálogo falhar depois do upload, o painel tenta remover do Drive os arquivos recém-enviados e mostra a mensagem de erro.

## Configuração única no Cloudflare

No projeto Pages `queroumpdf` > **Settings > Variables and Secrets**:

| Variável | Para que serve |
| --- | --- |
| `ADMIN_PASSWORD` | Senha do painel. |
| `SESSION_SECRET` | Assinatura do cookie de sessão e do estado do OAuth. |
| `GOOGLE_CLIENT_ID` | Client ID OAuth do Google (já existente). |
| `GOOGLE_CLIENT_SECRET` | Client secret do mesmo cliente OAuth do Google. |
| `DRIVE_PDFS_FOLDER_ID` | Opcional; padrão é a pasta `pdfs`. |
| `DRIVE_CAPAS_FOLDER_ID` | Opcional; padrão é a pasta `capas`. |
| `DRIVE_BACKUP_CATALOGO_FOLDER_ID` | Opcional; pasta do backup JSON. |

O binding KV `STATS` já está declarado em `wrangler.toml` e precisa existir também no painel do Cloudflare. Ele guarda o catálogo, o contador e o refresh token.

`GITHUB_TOKEN`, `GITHUB_OWNER`, `GITHUB_REPO` e `GITHUB_BRANCH` não são mais usados.

## Configuração única no Google Cloud

1. Em **Google Cloud Console > APIs & Services > Credentials**, abra o OAuth 2.0 Client ID do tipo **Web application** usado pelo site.
2. Em **Authorized redirect URIs**, adicione `https://queroumpdf.pages.dev/api/drive/oauth/callback`. Para testar localmente, adicione também `http://localhost:8788/api/drive/oauth/callback`.
3. Copie o **Client secret** para a variável `GOOGLE_CLIENT_SECRET` no Cloudflare.
4. Em **OAuth consent screen**, publique o app como **Em produção**. Se ficar em modo **Testando**, o refresh token expira em 7 dias e será preciso clicar em **Autorizar Google** novamente.

## Migração do catálogo

Na primeira leitura do painel (ou na primeira gravação), o catálogo é semeado no KV a partir de `public/data/catalogo.json`, que contém os 158 registros existentes. Depois disso, o KV passa a ser a fonte oficial. Use **Backup > Baixar JSON** para guardar uma cópia.

Se a autorização do Google expirar ou for revogada, o painel mostra **Drive não autorizado** e o botão **Autorizar Google** reaparece. Basta autorizar de novo.

## Desenvolvimento local

```bash
npm install
npm run dev
```

Crie um `.dev.vars` local (não versionar) com `ADMIN_PASSWORD`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.
