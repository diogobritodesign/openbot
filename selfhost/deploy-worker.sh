#!/usr/bin/env bash
# Publica o serviço de contas (Cloudflare Worker) da versão em checkout.
# Precisa: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID e os segredos do Worker no ambiente.
set -euo pipefail
cd "$(dirname "$0")/.."
node selfhost/patch-wrangler.mjs
cp selfhost/gate.ts apps/auth-api/src/selfhost-gate.ts
mkdir -p apps/auth-api/src/vendor/laser-flow
cd apps/auth-api
W=../../node_modules/.bin/wrangler
node -e '
const k=["EMAIL_SMTP_PASSWORD","SKILLS_ADMIN_TOKEN","SITE_REPORT_HASH_SECRET","REMOTE_TICKET_PRIVATE_JWK","REMOTE_TICKET_PUBLIC_JWKS","REMOTE_AUTH_WEBHOOK_SECRET","ALLOWED_EMAILS"];
const o={};for(const n of k){if(!process.env[n])throw new Error(n+" faltando");o[n]=process.env[n]}
require("fs").writeFileSync("/tmp/worker-secrets.json",JSON.stringify(o));'
$W d1 migrations apply DB --remote
$W d1 migrations apply BILLING_DB --remote
NODE_OPTIONS=--max-old-space-size=6144 npx vite build
# 1ª vez o Worker ainda não existe: faz deploy, depois põe os segredos e publica de novo
$W deploy --keep-vars --secrets-file /tmp/worker-secrets.json 2>/dev/null || {
  $W deploy --keep-vars || true
  $W secret bulk /tmp/worker-secrets.json
  $W deploy --keep-vars
}
rm -f /tmp/worker-secrets.json
curl -fsS "https://$(node -p 'require("../../selfhost/config.json").apiDomain')/health/live" && echo " ok"
