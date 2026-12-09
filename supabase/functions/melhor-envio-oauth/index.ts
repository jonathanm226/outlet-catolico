import {
  errorResponse,
  getSecret,
  jsonResponse,
  preflightResponse,
  rest,
  requireAdmin,
  saveSecret,
  supabaseFunctionUrl,
} from "../_shared/integration.ts";
import {
  exchangeToken,
  melhorEnvioBase,
  type MelhorEnvioConfig,
} from "../_shared/melhor-envio.ts";

function randomState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

type MercadoPagoConfig = { access_token: string; webhook_secret: string; environment: string };

async function redirectUrl(result: "connected" | "error") {
  const paymentConfig = await getSecret<MercadoPagoConfig>("mercadopago");
  const configured = String(paymentConfig?.metadata.site_url || "");
  if (!configured) throw new Error("Configure a URL pública da loja em Mercado Pago antes de conectar o Melhor Envio.");
  const siteUrl = new URL(configured);
  if (siteUrl.protocol !== "https:") throw new Error("A URL pública da loja precisa usar HTTPS.");
  siteUrl.pathname = `${siteUrl.pathname.replace(/\/+$/, "")}/painel.html`;
  siteUrl.searchParams.set("melhor_envio", result);
  return siteUrl;
}

async function redirectOrError(result: "connected" | "error") {
  try {
    return Response.redirect(await redirectUrl(result), 302);
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Não foi possível redirecionar o callback.", 500);
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return preflightResponse("GET, POST, OPTIONS");

  if (request.method === "POST") {
    try {
      await requireAdmin(request);
      const config = await getSecret<MelhorEnvioConfig>("melhor_envio");
      if (!config) return errorResponse("Salve primeiro as credenciais do aplicativo Melhor Envio.", 409);
      const state = randomState();
      await rest("outlet_oauth_states", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          state_hash: await hash(state),
          expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        }),
      });
      const callback = supabaseFunctionUrl("melhor-envio-oauth");
      const url = new URL(`${melhorEnvioBase(config.secret.environment)}/oauth/authorize`);
      url.searchParams.set("client_id", config.secret.client_id);
      url.searchParams.set("redirect_uri", callback);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("scope", "shipping-calculate shipping-checkout shipping-cart shipping-generate shipping-print");
      url.searchParams.set("state", state);
      return jsonResponse({ authorize_url: url.toString() });
    } catch (error) {
      return errorResponse(error instanceof Error ? error.message : "Não foi possível iniciar a autorização.", 401);
    }
  }

  if (request.method !== "GET") return errorResponse("Método não permitido.", 405);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  if (!code || !state || oauthError) return await redirectOrError("error");

  try {
    const stateHash = await hash(state);
    const rows = await rest(`outlet_oauth_states?state_hash=eq.${stateHash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=state_hash&limit=1`);
    if (!Array.isArray(rows) || rows.length !== 1) return await redirectOrError("error");
    await rest(`outlet_oauth_states?state_hash=eq.${stateHash}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });

    const config = await getSecret<MelhorEnvioConfig>("melhor_envio");
    if (!config) throw new Error("Credenciais do aplicativo Melhor Envio não configuradas.");
    const token = await exchangeToken(config.secret, {
      grant_type: "authorization_code",
      code,
    });
    if (!token.refresh_token) throw new Error("O Melhor Envio não retornou um token de renovação.");
    await saveSecret("melhor_envio_oauth", {
      access_token: token.access_token,
      refresh_token: token.refresh_token,
      expires_at: Date.now() + Number(token.expires_in || 0) * 1000,
    });
    return await redirectOrError("connected");
  } catch (error) {
    console.error("Falha no callback OAuth Melhor Envio:", error);
    return await redirectOrError("error");
  }
});
