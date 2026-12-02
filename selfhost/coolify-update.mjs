// Envia o compose (com o seccomp.json da versão) e OPENBOT_VERSION ao Coolify e dispara o redeploy.
// Uso: node selfhost/coolify-update.mjs <versão sem v>   (env: COOLIFY_URL, COOLIFY_TOKEN, COOLIFY_SERVICE_UUID)
import { readFileSync } from "node:fs";
const version = process.argv[2];
if (!/^\d+\.\d+\.\d+/.test(version ?? "")) throw new Error("versão inválida: " + version);
const { COOLIFY_URL, COOLIFY_TOKEN, COOLIFY_SERVICE_UUID } = process.env;
const api = (path, init = {}) =>
  fetch(`${COOLIFY_URL}/api/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${COOLIFY_TOKEN}`, "Content-Type": "application/json", ...init.headers },
  }).then(async (r) => { const t = await r.text(); if (!r.ok) throw new Error(`${path}: ${r.status} ${t}`); return t ? JSON.parse(t) : {}; });

const seccomp = readFileSync("docker/seccomp.json", "utf8").trim();
const indented = seccomp.split("\n").map((l) => "          " + l).join("\n");
const compose = readFileSync("selfhost/coolify-compose.yaml", "utf8").replace(
  "        target: /etc/openbot-seccomp.json\n        read_only: true\n",
  `        target: /etc/openbot-seccomp.json\n        read_only: true\n        content: |\n${indented}\n`,
);
const raw = Buffer.from(compose).toString("base64");
await api(`/services/${COOLIFY_SERVICE_UUID}`, { method: "PATCH", body: JSON.stringify({ docker_compose_raw: raw }) });
await api(`/services/${COOLIFY_SERVICE_UUID}/envs`, {
  method: "PATCH", body: JSON.stringify({ key: "OPENBOT_VERSION", value: version }),
});
const r = await api(`/services/${COOLIFY_SERVICE_UUID}/restart?latest=true`, { method: "POST" });
console.log("Coolify:", JSON.stringify(r));
