# OpenBot self-hosted (diogobrito.com.br)

Este branch (`selfhost`) guarda **só** as minhas configs. O código é sempre o da tag oficial
de `nightly-labs/openbot`; nada do código-fonte é alterado, então nunca há conflito.

| Peça | Onde |
| --- | --- |
| Serviço de contas | Cloudflare Worker `openbot-auth-api` → `https://openbot-api.diogobrito.com.br` |
| Signal | Coolify (VPS) → `wss://openbot-signal.diogobrito.com.br/v1/signal` |
| TURN | Coolify (VPS, rede host) → `openbot-turn.diogobrito.com.br` |
| Servidor OpenBot | Coolify (VPS), imagem oficial `ghcr.io/nightly-labs/openbot` |
| E-mail do login | Resend, remetente `login@mail.diogobrito.com.br` |

## Atualizar (1 clique)
Actions → **Atualizar OpenBot (self-hosted)** → *Run workflow* (deixe a versão vazia = última).
Todo dia o workflow checa se saiu versão nova e abre uma issue avisando.

## Voltar versão (rollback)
Mesmo botão, digitando a tag anterior (ex.: `v0.81.0`). As tags `instalado-vX` mostram o histórico.
Obs.: migrações do banco do Worker só andam para frente; se um rollback reclamar, rode com
"Não publicar o serviço de contas" marcado.

## Arquivos
- `selfhost/config.json` – domínios, IDs dos bancos D1, SMTP.
- `selfhost/patch-wrangler.mjs` – ajusta o `wrangler.jsonc` oficial na hora do deploy.
- `selfhost/coolify-compose.yaml` – stack da VPS.
- Segredos ficam em *Settings → Secrets* do GitHub e nas variáveis do Coolify.
