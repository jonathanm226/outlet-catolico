import {
  errorResponse,
  deleteSecret,
  getSecret,
  jsonResponse,
  preflightResponse,
  readJson,
  requireAdmin,
  saveSecret,
  supabaseFunctionUrl,
} from "../_shared/integration.ts";

type MercadoPagoConfig = {
  access_token: string;
  webhook_secret: string;
  environment: "test" | "production";
};

type MelhorEnvioConfig = {
  client_id: string;
  client_secret: string;
  environment: "sandbox" | "production";
  origin_postal_code: string;
  support_email: string;
  sender: Record<string, string>;
};

function normalizeSender(value: Record<string, unknown>) {
  const keys = [
    "name", "email", "phone", "document", "company_document", "state_register",
    "address", "number", "complement", "district", "city", "postal_code", "state_abbr",
  ];
  const sender: Record<string, string> = {};
  for (const key of keys) {
    const raw = value[key];
    sender[key] = typeof raw === "string" ? raw.trim().slice(0, 160) : "";
  }
  sender.postal_code = sender.postal_code.replace(/\D/g, "");
  sender.state_abbr = sender.state_abbr.toUpperCase();
  sender.document = sender.document.replace(/\D/g, "");
  sender.company_document = sender.company_document.replace(/\D/g, "");
  return sender;
}

async function responseStatus() {
  const [mp, me, oauth] = await Promise.all([
    getSecret<MercadoPagoConfig>("mercadopago"),
    getSecret<MelhorEnvioConfig>("melhor_envio"),
    getSecret<Record<string, unknown>>("melhor_envio_oauth"),
  ]);
  const callback_url = supabaseFunctionUrl("melhor-envio-oauth");
  return {
    callback_url,
    mercadopago: {
      access_token_configured: Boolean(mp?.secret.access_token),
      webhook_secret_configured: Boolean(mp?.secret.webhook_secret),
      environment: mp?.secret.environment || "",
      site_url: String(mp?.metadata.site_url || ""),
    },
    melhor_envio: {
      client_id_configured: Boolean(me?.secret.client_id),
      client_secret_configured: Boolean(me?.secret.client_secret),
      connected: Boolean(oauth?.secret.access_token),
      environment: me?.secret.environment || "",
      origin_postal_code: String(me?.secret.origin_postal_code || ""),
      support_email: String(me?.secret.support_email || ""),
      sender: me?.secret.sender || {},
    },
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return preflightResponse();
  if (request.method !== "POST") return errorResponse("Método não permitido.", 405);

  try {
    await requireAdmin(request);
    const body = await readJson(request);
    if (body.action === "status") return jsonResponse(await responseStatus());
    if (body.action !== "save") return errorResponse("Ação inválida.");
    if (body.provider !== "mercadopago" && body.provider !== "melhor_envio") {
      return errorResponse("Integração inválida.");
    }

    const values = body.values && typeof body.values === "object" ? body.values as Record<string, unknown> : {};
    if (body.provider === "mercadopago") {
      const current = await getSecret<MercadoPagoConfig>("mercadopago");
      const accessToken = typeof values.access_token === "string" && values.access_token.trim()
        ? values.access_token.trim()
        : current?.secret.access_token || "";
      const webhookSecret = typeof values.webhook_secret === "string" && values.webhook_secret.trim()
        ? values.webhook_secret.trim()
        : current?.secret.webhook_secret || "";
      const environment = values.environment;
      const siteUrl = typeof values.site_url === "string" ? values.site_url.trim().replace(/\/+$/, "") : "";
      if (!accessToken || !webhookSecret) return errorResponse("Access Token e segredo do Webhook são obrigatórios.");
      if (environment !== "test" && environment !== "production") return errorResponse("Ambiente Mercado Pago inválido.");
      if (current && current.secret.environment !== environment
        && (!values.access_token || !values.webhook_secret)) {
        return errorResponse("Ao trocar o ambiente, informe as novas credenciais desse ambiente.");
      }
      if (environment === "test" && !accessToken.startsWith("TEST-")) {
        return errorResponse("No ambiente de teste, use um Access Token iniciado por TEST-.");
      }
      if (environment === "production" && accessToken.startsWith("TEST-")) {
        return errorResponse("O ambiente de produção não pode usar Access Token de teste.");
      }
      let site: URL;
      try {
        site = new URL(siteUrl);
      } catch {
        return errorResponse("Informe a URL pública HTTPS da loja.");
      }
      if (site.protocol !== "https:") return errorResponse("A URL da loja precisa usar HTTPS.");
      await saveSecret("mercadopago", {
        access_token: accessToken,
        webhook_secret: webhookSecret,
        environment,
      }, { site_url: site.origin + site.pathname.replace(/\/+$/, "") });
    } else {
      const current = await getSecret<MelhorEnvioConfig>("melhor_envio");
      const clientId = typeof values.client_id === "string" && values.client_id.trim()
        ? values.client_id.trim()
        : current?.secret.client_id || "";
      const clientSecret = typeof values.client_secret === "string" && values.client_secret.trim()
        ? values.client_secret.trim()
        : current?.secret.client_secret || "";
      const environment = values.environment;
      const originPostalCode = typeof values.origin_postal_code === "string"
        ? values.origin_postal_code.replace(/\D/g, "")
        : "";
      const supportEmail = typeof values.support_email === "string" ? values.support_email.trim() : "";
      const sender = normalizeSender(values.sender && typeof values.sender === "object"
        ? values.sender as Record<string, unknown>
        : {});
      if (!clientId || !clientSecret) return errorResponse("Client ID e Client Secret são obrigatórios.");
      if (environment !== "sandbox" && environment !== "production") return errorResponse("Ambiente Melhor Envio inválido.");
      if (current && current.secret.environment !== environment
        && (!values.client_id || !values.client_secret)) {
        return errorResponse("Ao trocar o ambiente, informe o Client ID e o Client Secret do novo ambiente.");
      }
      if (!/^\d{8}$/.test(originPostalCode)) return errorResponse("O CEP de origem deve conter 8 dígitos.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) return errorResponse("E-mail de suporte inválido.");
      if (!sender.name || !sender.email || !sender.phone || !sender.address || !sender.number
        || !sender.district || !sender.city || !/^\d{8}$/.test(sender.postal_code)
        || !/^[A-Z]{2}$/.test(sender.state_abbr)) {
        return errorResponse("Preencha todos os dados obrigatórios do remetente e um CEP válido.");
      }
      if (!/^\d{14}$/.test(sender.company_document) || !sender.state_register) {
        return errorResponse("Para emitir etiqueta com NF-e, informe o CNPJ do remetente e a inscrição estadual (ou Isento).");
      }
      if (sender.document) return errorResponse("O fluxo de etiqueta com NF-e exige CNPJ; deixe o campo CPF do remetente vazio.");
      const environmentChanged = current?.secret.environment !== environment
        || current?.secret.client_id !== clientId
        || current?.secret.client_secret !== clientSecret;
      if (environmentChanged) await deleteSecret("melhor_envio_oauth");
      await saveSecret("melhor_envio", {
        client_id: clientId,
        client_secret: clientSecret,
        environment,
        origin_postal_code: originPostalCode,
        support_email: supportEmail,
        sender,
      });
    }
    return jsonResponse(await responseStatus());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao gerenciar as integrações.";
    const status = /sessão|administrativa|autorização/i.test(message) ? 401 : 500;
    return errorResponse(message, status);
  }
});
