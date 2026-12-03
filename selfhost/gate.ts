// Trava de acesso da instância self-hosted: só e-mails em ALLOWED_EMAILS (segredo do Worker,
// separados por vírgula) conseguem pedir/usar código de login. Envolve a entrada oficial sem alterá-la.
// Copiado para apps/auth-api/src/selfhost-gate.ts no deploy.
import official from "./worker-entry";
export * from "./worker-entry";

type Env = { ALLOWED_EMAILS?: string };
const deny = (status: number, error: string) =>
  new Response(JSON.stringify({ error, message: "Esta instância é privada." }), {
    status,
    headers: { "content-type": "application/json" },
  });

export default {
  ...official,
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const path = new URL(request.url).pathname;
    // Login por empresa (SSO) não é usado aqui.
    if (/^\/v1\/(auth|mobile-auth)\/company\//.test(path)) return deny(403, "private_instance");
    if (request.method === "POST" && /^\/v1\/(auth|mobile-auth)\/email\//.test(path)) {
      const allowed = (env.ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      if (allowed.length === 0) return deny(503, "gate_not_configured");
      let email = "";
      try {
        const body = (await request.clone().json()) as { email?: unknown };
        if (typeof body.email === "string") email = body.email.trim().toLowerCase();
      } catch {}
      if (email && !allowed.includes(email)) return deny(403, "private_instance");
    }
    return (official as { fetch: (r: Request, e: Env, c: ExecutionContext) => Promise<Response> }).fetch(request, env, ctx);
  },
};
