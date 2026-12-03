// Ajusta apps/auth-api/wrangler.jsonc para a instância self-hosted SEM commitar a mudança.
// Roda no CI antes do deploy. Lê os valores de selfhost/config.json e do ambiente.
import { readFileSync, writeFileSync } from "node:fs";

const file = "apps/auth-api/wrangler.jsonc";
const cfg = JSON.parse(readFileSync("selfhost/config.json", "utf8"));

function stripJsonc(src) {
  let out = "", i = 0, inStr = false;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (inStr) {
      out += c;
      if (c === "\\") { out += n; i += 2; continue; }
      if (c === '"') inStr = false;
      i++; continue;
    }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === "/" && n === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") { i = src.indexOf("*/", i + 2) + 2; continue; }
    out += c; i++;
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

const w = JSON.parse(stripJsonc(readFileSync(file, "utf8")));
const api = cfg.apiDomain, signal = cfg.signalDomain;

w.main = "src/selfhost-gate.ts"; // trava: só e-mails permitidos
w.routes = [{ pattern: api, custom_domain: true }];
delete w.services;          // email relay / media gateway: são só da plataforma oficial
delete w.send_email;
w.observability = { enabled: true };

for (const db of w.d1_databases) {
  const id = cfg.d1[db.binding];
  if (!id) throw new Error(`Sem database_id para ${db.binding} em selfhost/config.json`);
  db.database_id = id;
}
for (const b of w.r2_buckets) delete b.preview_bucket_name;

const v = w.vars;
const drop = [
  "EMAIL_SMTP_OVERFLOW_USERNAME", "EMAIL_SMTP_OVERFLOW_2_USERNAME", "EMAIL_SMTP_OVERFLOW_3_USERNAME",
  "REMOTE_SIGNAL_HOMES", "REMOTE_SIGNAL_HOME_LOCATIONS", "REMOTE_SIGNAL_HOME_COUNTRIES",
  "REMOTE_AUTH_WEBHOOK_URLS", "SIGNAL_ENTRY_ZONE_ID", "GITHUB_APP_CLIENT_ID",
  "CF_ACCESS_TEAM_DOMAIN", "CF_ACCESS_ADMIN_AUD", "APNS_TEAM_ID", "APNS_TOPIC",
];
for (const k of drop) delete v[k];
Object.assign(v, {
  EMAIL_SMTP_HOST: cfg.smtp.host,
  EMAIL_SMTP_PORT: String(cfg.smtp.port),
  // usuário/remetente vêm de segredos para não expor o e-mail no repositório público
  EMAIL_SMTP_USERNAME: process.env.EMAIL_SMTP_USERNAME || cfg.smtp.username,
  EMAIL_FROM: process.env.EMAIL_FROM || cfg.smtp.from,
  EMAIL_REPLY_TO: "",
  EMAIL_LICENSE_FROM: "",
  EMAIL_LICENSE_REPLY_TO: "",
  REMOTE_TICKET_KEY_ID: cfg.ticketKeyId,
  REMOTE_SIGNAL_URL: `wss://${signal}/v1/signal`,
  REMOTE_AUTH_WEBHOOK_URL: `https://${signal}/internal/auth-events`,
  SIGNAL_INGRESS_HOME_MODE: "off",
  HOSTED_SERVERS_ENABLED: "false",
  HOSTED_SERVERS_ALLOWED_USER_IDS: "",
  BILLING_COUNTRY_REQUIRED: "false",
  LICENSE_TRIAL_END: "2099-12-31T00:00:00Z",
  ...(cfg.extraVars ?? {}),
});

delete w.env; // só usamos o ambiente principal
writeFileSync(file, JSON.stringify(w, null, 2) + "\n");
console.log(`wrangler.jsonc ajustado para ${api}`);
