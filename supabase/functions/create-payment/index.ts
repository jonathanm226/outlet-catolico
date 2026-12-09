import {
  errorResponse,
  getSecret,
  jsonResponse,
  money,
  preflightResponse,
  readJson,
  rest,
} from "../_shared/integration.ts";
import {
  getMelhorEnvioAccessToken,
  quoteShipping,
  type MelhorEnvioConfig,
  type ShippingProduct,
} from "../_shared/melhor-envio.ts";

type MercadoPagoConfig = {
  access_token: string;
  webhook_secret: string;
  environment: "test" | "production";
};

function isValidCpf(value: string) {
  const cpf = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index++) sum += Number(cpf[index]) * (length + 1 - index);
    const result = (sum * 10) % 11;
    return result === 10 ? 0 : result;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

function validCustomer(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const customer = value as Record<string, unknown>;
  const result = {
    name: typeof customer.name === "string" ? customer.name.trim().slice(0, 120) : "",
    email: typeof customer.email === "string" ? customer.email.trim().slice(0, 254).toLowerCase() : "",
    phone: typeof customer.phone === "string" ? customer.phone.replace(/\D/g, "").slice(0, 13) : "",
    document: typeof customer.document === "string" ? customer.document.replace(/\D/g, "") : "",
    postal_code: typeof customer.postal_code === "string" ? customer.postal_code.replace(/\D/g, "") : "",
    address: typeof customer.address === "string" ? customer.address.trim().slice(0, 150) : "",
    number: typeof customer.number === "string" ? customer.number.trim().slice(0, 20) : "",
    complement: typeof customer.complement === "string" ? customer.complement.trim().slice(0, 100) : "",
    district: typeof customer.district === "string" ? customer.district.trim().slice(0, 100) : "",
    city: typeof customer.city === "string" ? customer.city.trim().slice(0, 100) : "",
    state: typeof customer.state === "string" ? customer.state.trim().toUpperCase() : "",
  };
  if ((result.phone.length === 12 || result.phone.length === 13) && result.phone.startsWith("55")) {
    result.phone = result.phone.slice(2);
  }
  if (!result.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)
    || !/^\d{10,11}$/.test(result.phone) || !isValidCpf(result.document)
    || !/^\d{8}$/.test(result.postal_code) || !result.address || !result.number
    || !result.district || !result.city || !/^[A-Z]{2}$/.test(result.state)) return null;
  return result;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return preflightResponse();
  if (request.method !== "POST") return errorResponse("Método não permitido.", 405);

  let orderId: string | null = null;
  try {
    const body = await readJson(request);
    const customer = validCustomer(body.customer);
    if (!customer) return errorResponse("Confira os dados do comprador, endereço e CPF.", 422);
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) return errorResponse("Carrinho inválido.");
    if (!Number.isInteger(Number(body.shipping_service_id)) || Number(body.shipping_service_id) < 1) {
      return errorResponse("Selecione uma opção de frete válida.");
    }

    const quantities = new Map<string, number>();
    for (const item of body.items) {
      const id = item && (typeof item.id === "string" || typeof item.id === "number") ? String(item.id) : "";
      if (!/^[\w-]{1,64}$/.test(id)) return errorResponse("Produto inválido.");
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) return errorResponse("Quantidade inválida.");
      quantities.set(id, (quantities.get(id) || 0) + quantity);
    }
    const ids = [...quantities.keys()];
    const products = await rest(
      `outlet_produtos?id=in.(${ids.join(",")})&select=id,nome,preco,preco_promocional,promocao_fim,estoque,peso_kg,comprimento_cm,largura_cm,altura_cm`,
    ) as Array<Record<string, unknown>>;
    if (!Array.isArray(products) || products.length !== ids.length) return errorResponse("Um ou mais produtos não estão disponíveis.", 409);

    const today = new Date().toISOString().slice(0, 10);
    const checkoutItems = products.map((product) => {
      const quantity = quantities.get(String(product.id)) || 0;
      const stock = Number(product.estoque);
      const promoPrice = Number(product.preco_promocional);
      const price = product.promocao_fim && String(product.promocao_fim) >= today && promoPrice > 0
        ? promoPrice
        : Number(product.preco);
      return {
        id: String(product.id),
        nome: String(product.nome || "Produto").slice(0, 100),
        quantity,
        unitary_value: money(price),
        subtotal: money(price) * quantity,
        stock,
        weight_kg: Number(product.peso_kg),
        comprimento_cm: Number(product.comprimento_cm),
        largura_cm: Number(product.largura_cm),
        altura_cm: Number(product.altura_cm),
      };
    });
    if (checkoutItems.some((item) => item.quantity < 1 || !Number.isFinite(item.unitary_value)
      || item.unitary_value <= 0 || !Number.isFinite(item.stock) || item.stock < item.quantity)) {
      return errorResponse("Um ou mais produtos não têm estoque/preço disponível.", 409);
    }
    if (checkoutItems.some((item) => ![item.weight_kg, item.comprimento_cm, item.largura_cm, item.altura_cm]
      .every((value) => Number.isFinite(value) && value > 0))) {
      return errorResponse("Preencha peso e dimensões dos produtos antes de concluir o pedido.", 422);
    }

    const shippingConfig = await getSecret<MelhorEnvioConfig>("melhor_envio");
    const paymentConfig = await getSecret<MercadoPagoConfig>("mercadopago");
    if (!shippingConfig || !paymentConfig) return errorResponse("Configure Mercado Pago e Melhor Envio antes de aceitar pagamentos.", 503);
    const shippingToken = await getMelhorEnvioAccessToken(shippingConfig.secret);
    const rates = await quoteShipping(shippingConfig.secret, shippingToken, customer.postal_code, checkoutItems);
    const chosenRate = rates.find((rate) => Number(rate.service_id) === Number(body.shipping_service_id));
    if (!chosenRate) return errorResponse("A opção de frete selecionada expirou. Calcule o frete novamente.", 409);

    const itemSubtotal = money(checkoutItems.reduce((sum, item) => sum + item.subtotal, 0));
    const total = money(itemSubtotal + Number(chosenRate.price));
    const newOrderId = crypto.randomUUID();
    const order = await rest("outlet_pedidos_online", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        id: newOrderId,
        cliente_nome: customer.name,
        cliente_telefone: customer.phone,
        cliente_email: customer.email,
        cliente_documento: customer.document,
        endereco_entrega: {
          address: customer.address,
          number: customer.number,
          complement: customer.complement,
          district: customer.district,
          city: customer.city,
          state_abbr: customer.state,
          postal_code: customer.postal_code,
        },
        itens: checkoutItems.map(({ id, nome, quantity, unitary_value }) => ({ id, nome, quantity, unitary_value })),
        total,
        frete_escolhido: chosenRate,
        external_reference: newOrderId,
      }),
    }) as Array<Record<string, unknown>>;
    if (!Array.isArray(order) || order.length !== 1 || order[0].id !== newOrderId) {
      throw new Error("O banco não confirmou a criação do pedido.");
    }
    orderId = newOrderId;

    const mpItems = checkoutItems.map((item) => ({
      id: item.id,
      title: item.nome,
      quantity: item.quantity,
      currency_id: "BRL",
      unit_price: item.unitary_value,
    }));
    mpItems.push({
      id: "shipping",
      title: `Frete ${String(chosenRate.service_name)}`,
      quantity: 1,
      currency_id: "BRL",
      unit_price: Number(chosenRate.price),
    });

    const siteUrl = String(paymentConfig.metadata.site_url || "");
    const validSiteUrl = new URL(siteUrl);
    if (validSiteUrl.protocol !== "https:") throw new Error("A URL pública da loja deve usar HTTPS.");
    const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/mercadopago-webhook`;
    const paymentResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paymentConfig.secret.access_token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": orderId,
      },
      body: JSON.stringify({
        items: mpItems,
        payer: {
          name: customer.name,
          email: customer.email,
          phone: { area_code: customer.phone.slice(0, 2), number: customer.phone.slice(2) },
          identification: { type: "CPF", number: customer.document },
          address: {
            zip_code: customer.postal_code,
            street_name: customer.address,
            street_number: customer.number,
          },
        },
        external_reference: orderId,
        metadata: { order_id: orderId },
        notification_url: webhookUrl,
        back_urls: {
          success: `${validSiteUrl.origin}${validSiteUrl.pathname}?payment=success`,
          failure: `${validSiteUrl.origin}${validSiteUrl.pathname}?payment=failure`,
          pending: `${validSiteUrl.origin}${validSiteUrl.pathname}?payment=pending`,
        },
        auto_return: "approved",
        statement_descriptor: "OUTLET CAT",
      }),
    });
    const preference = await paymentResponse.json();
    if (!paymentResponse.ok || !preference.id) {
      throw new Error(typeof preference.message === "string" ? preference.message : "Mercado Pago não aceitou a preferência.");
    }
    await rest(`outlet_pedidos_online?id=eq.${orderId}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ preference_id: String(preference.id), updated_at: new Date().toISOString() }),
    });
    const checkoutUrl = paymentConfig.secret.environment === "test"
      ? preference.sandbox_init_point
      : preference.init_point;
    if (typeof checkoutUrl !== "string" || !checkoutUrl.startsWith("https://")) {
      throw new Error("Mercado Pago não retornou um endereço seguro de checkout.");
    }
    return jsonResponse({ order_id: orderId, checkout_url: checkoutUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível iniciar o pagamento.";
    if (orderId) {
      await rest(`outlet_pedidos_online?id=eq.${orderId}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ status: "checkout_error", updated_at: new Date().toISOString() }),
      }).catch((updateError) => console.error("Falha ao registrar erro de checkout:", updateError));
    }
    console.error("Erro ao criar preferência Mercado Pago:", message);
    return errorResponse(message, 502);
  }
});
