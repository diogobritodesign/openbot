#!/usr/bin/env bash
# Plano B do botão "Atualizar" quando o GitHub Actions não puder rodar.
# Uso: bash selfhost/update-local.sh [vX.Y.Z]   (vazio = última release)
# Lê os segredos de ~/.openbot-selfhost (secrets.json + tokens).
set -euo pipefail
H=~/.openbot-selfhost; W=$H/work
export PATH=$W/tools/node_modules/.bin:$PATH TMPDIR=$W/tmp
mkdir -p "$TMPDIR"
TAG="${1:-$(gh api repos/nightly-labs/openbot/releases/latest --jq .tag_name)}"
V="${TAG#v}"
echo ">> Atualizando para $TAG"

rm -rf "$W/build" && git clone -q --depth 1 --branch "$TAG" https://github.com/nightly-labs/openbot.git "$W/build"
git clone -q --depth 1 --branch selfhost https://github.com/diogobritodesign/openbot.git "$W/sh"
cp -r "$W/sh/selfhost" "$W/build/" && rm -rf "$W/sh"
cd "$W/build"
bun install --frozen-lockfile --ignore-scripts

export CLOUDFLARE_API_TOKEN=$(cat ~/.cf_openbot_token)
export CLOUDFLARE_ACCOUNT_ID=65905785601e48671b1ce47b3f77d872
export EMAIL_SMTP_PASSWORD=$(cat ~/.resend_openbot_key)
eval "$(node -e 'const s=require(process.env.HOME+"/.openbot-selfhost/secrets.json");for(const k of ["SKILLS_ADMIN_TOKEN","SITE_REPORT_HASH_SECRET","REMOTE_TICKET_PRIVATE_JWK","REMOTE_TICKET_PUBLIC_JWKS","REMOTE_AUTH_WEBHOOK_SECRET"])console.log(`export ${k}=${JSON.stringify(s[k])}`)')"
[ "${SKIP_WORKER:-0}" = 1 ] || bash selfhost/deploy-worker.sh

o=ghcr.io/diogobritodesign
docker build -q -f remote/coturn/Dockerfile -t $o/openbot-coturn:$V . && docker push -q $o/openbot-coturn:$V
docker build -q -f remote/api/Dockerfile --build-arg OPENBOT_SOURCE_COMMIT=$(git rev-parse HEAD) -t $o/openbot-signal:$V . && docker push -q $o/openbot-signal:$V

COOLIFY_URL=http://187.127.1.230:8000 COOLIFY_TOKEN=$(cat ~/.coolify_token) COOLIFY_SERVICE_UUID=ap4jnrctoap816pgmszkzdi2 \
  node selfhost/coolify-update.mjs "$V"
echo ">> OpenBot $TAG instalado"
