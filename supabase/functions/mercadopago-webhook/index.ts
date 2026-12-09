import {
  errorResponse,
  getSecret,
  jsonResponse,
  preflightResponse,
  rest,
} from "../_shared/integration.ts";

type MercadoPagoConfig = {
  access_token: string;
  webhook_secret: string;
  environment: "test" | "production";
};

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index++) result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return result === 0;
}

async function signature(secret: string, manifest: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return preflightResponse();
  if (request.method !== "POST") return errorResponse("Método não permitido.", 405);
  try {
    const config = await getSecret<MercadoPagoConfig>("mercadopago");
    if (!config?.secret.webhook_secret || !config.secret.access_token) {
      return errorResponse("Webhook Mercado Pago não configurado.", 503);
    }
    const url = new URL(request.url);
    let body: Record<string, unknown> = {};
    try {
      body = await request.json();
    } catch (error) {
      if (!url.searchParams.get("data.id") && !url.searchParams.get("id")) throw error;
    }
    const paymentData = body.data && typeof body.data === "object"
      ? body.data as Record<string, unknown>
      : {};
    const paymentId = String(paymentData.id || url.searchParams.get("data.id") || url.searchParams.get("id") || "");
    const requestId = request.headers.get("x-request-id") || "";
    const signatureHeader = request.headers.get("x-signature") || "";
    const parts = Object.fromEntries(signatureHeader.split(",").map((part: string) => {
      const [key, value] = part.trim().split("=", 2);
      return [key, value];
    }));
    const timestamp = parts.ts || "";
    const received = parts.v1 || "";
    const timestampNumber = Number(timestamp);
    if (!paymentId || !/^\d+$/.test(paymentId) || !timestamp || !Number.isFinite(timestampNumber)
      || !received || !requestId) {
      return errorResponse("Assinatura ou identificadores do Webhook inválidos.", 401);
    }
    const expected = await signature(config.secret.webhook_secret, `id:${paymentId};request-id:${requestId};ts:${timestamp};`);
    if (!constantTimeEqual(expected, received.toLowerCase())) return errorResponse("Assinatura do Webhook inválida.", 401);

    const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${config.secret.access_token}` },
    });
    const payment = await paymentResponse.json();
    if (!paymentResponse.ok) return errorResponse("Não foi possível verificar o pagamento no Mercado Pago.", 502);
    if (typeof payment.external_reference !== "string" || !payment.external_reference) {
      return errorResponse("Pagamento sem referência de pedido válida.", 422);
    }

    const orders = await rest(
      `outlet_pedidos_online?id=eq.${encodeURIComponent(payment.external_reference)}&select=id,total,external_reference&limit=1`,
    ) as Array<Record<string, unknown>>;
    if (!Array.isArray(orders) || orders.length !== 1
      || orders[0].external_reference !== payment.external_reference) {
      return errorResponse("Pedido correspondente ao pagamento não encontrado.", 404);
    }
    if (payment.status === "approved") {
      if (payment.currency_id !== "BRL" || Number(payment.transaction_amount) !== Number(orders[0].total)) {
        return errorResponse("Valor ou moeda do pagamento não corresponde ao pedido.", 422);
      }
    }
    const result = await rest("rpc/apply_online_payment", {
      method: "POST",
      body: JSON.stringify({
        p_order_id: orders[0].id,
        p_payment_status: String(payment.status || "pending"),
        p_payment_id: String(payment.id),
      }),
    });
    return jsonResponse({ received: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao processar o Webhook.";
    console.error("Erro no Webhook Mercado Pago:", message);
    return errorResponse(message, 500);
  }
});
