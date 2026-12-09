import {
  errorResponse,
  getSecret,
  jsonResponse,
  preflightResponse,
  readJson,
  rest,
  requireAdmin,
} from "../_shared/integration.ts";
import {
  buildShipmentProducts,
  getMelhorEnvioAccessToken,
  melhorEnvioRequest,
  type MelhorEnvioConfig,
  type ShippingProduct,
} from "../_shared/melhor-envio.ts";

type OnlineOrder = {
  id: string;
  status: string;
  shipping_status: string;
  shipping_cart_id: string | null;
  shipping_payload: Record<string, unknown>;
  shipping_label_id: string | null;
  label_url: string | null;
  itens: Array<{ id: string; nome: string; quantity: number; unitary_value: number }>;
  total: number;
  frete_escolhido: {
    service_id: number;
    price: number;
    packages: Array<{
      format: string;
      height: number;
      width: number;
      length: number;
      weight: number;
      insurance_value: number;
    }>;
  };
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string;
  cliente_documento: string;
  endereco_entrega: Record<string, string>;
};

async function updateOrder(id: string, expectedStatus: string, patch: Record<string, unknown>) {
  const rows = await rest(
    `outlet_pedidos_online?id=eq.${encodeURIComponent(id)}&shipping_status=eq.${encodeURIComponent(expectedStatus)}&select=id`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    },
  );
  return Array.isArray(rows) && rows.length === 1;
}

function extractId(value: unknown) {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id: unknown }).id;
    if (typeof id === "string" || typeof id === "number") return String(id);
  }
  return "";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return preflightResponse();
  if (request.method !== "POST") return errorResponse("Método não permitido.", 405);
  try {
    await requireAdmin(request);
    const body = await readJson(request);
    const orderId = typeof body.order_id === "string" ? body.order_id : "";
    const invoiceKey = typeof body.invoice_key === "string" ? body.invoice_key.replace(/\D/g, "") : "";
    if (!/^[\da-f-]{36}$/i.test(orderId)) return errorResponse("Pedido inválido.");
    if (!/^\d{44}$/.test(invoiceKey)) return errorResponse("Informe a chave NF-e com exatamente 44 dígitos.");

    const orders = await rest(
      `outlet_pedidos_online?id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
    ) as OnlineOrder[];
    if (!Array.isArray(orders) || orders.length !== 1) return errorResponse("Pedido não encontrado.", 404);
    const order = orders[0];
    if (order.status !== "paid") return errorResponse("A etiqueta só pode ser criada após pagamento aprovado.", 409);
    if (order.label_url) return jsonResponse({ label_url: order.label_url, shipping_status: order.shipping_status });

    const configResult = await getSecret<MelhorEnvioConfig>("melhor_envio");
    if (!configResult) return errorResponse("Configure primeiro o Melhor Envio.", 503);
    const config = configResult.secret;
    const token = await getMelhorEnvioAccessToken(config);

    if (order.shipping_status === "not_started") {
      const products = await rest(
        `outlet_produtos?id=in.(${order.itens.map((item) => item.id).join(",")})&select=id,nome,peso_kg,comprimento_cm,largura_cm,altura_cm`,
      ) as Array<Record<string, unknown>>;
      if (!Array.isArray(products) || products.length !== order.itens.length) {
        throw new Error("Não foi possível carregar as medidas dos produtos do pedido.");
      }
      const shippingProducts: ShippingProduct[] = products.map((product) => {
        const orderItem = order.itens.find((item) => String(item.id) === String(product.id));
        return {
          id: String(product.id),
          nome: String(product.nome || orderItem?.nome || "Produto").slice(0, 100),
          quantity: Number(orderItem?.quantity),
          unitary_value: Number(orderItem?.unitary_value),
          weight_kg: Number(product.peso_kg),
          comprimento_cm: Number(product.comprimento_cm),
          largura_cm: Number(product.largura_cm),
          altura_cm: Number(product.altura_cm),
        };
      });
      if (shippingProducts.some((product) => ![product.weight_kg, product.comprimento_cm, product.largura_cm, product.altura_cm]
        .every((value) => Number.isFinite(value) && value > 0))) {
        throw new Error("Um produto do pedido está sem peso ou dimensões válidas.");
      }
      const claimed = await updateOrder(order.id, "not_started", {
        shipping_status: "creating_cart",
        shipping_payload: { invoice_key: invoiceKey },
      });
      if (!claimed) return errorResponse("Outro processo já está preparando esta etiqueta. Atualize os pedidos.", 409);
      const address = order.endereco_entrega;
      const sender = config.sender;
      const cart = await melhorEnvioRequest<Record<string, unknown>>(config, token, "/api/v2/me/cart", {
        service: Number(order.frete_escolhido.service_id),
        from: { ...sender, country_id: "BR" },
        to: {
          name: order.cliente_nome,
          email: order.cliente_email,
          phone: order.cliente_telefone,
          document: order.cliente_documento,
          company_document: "",
          address: address.address,
          number: address.number,
          complement: address.complement || "",
          district: address.district,
          city: address.city,
          state_abbr: address.state_abbr,
          postal_code: address.postal_code,
          country_id: "BR",
        },
        products: buildShipmentProducts(shippingProducts),
        volumes: order.frete_escolhido.packages.map((pack) => ({
          height: pack.height,
          width: pack.width,
          length: pack.length,
          weight: pack.weight,
        })),
        options: {
          insurance_value: order.itens.reduce((sum, item) => sum + Number(item.unitary_value) * Number(item.quantity), 0),
          receipt: false,
          own_hand: false,
          reverse: false,
          non_commercial: false,
          invoice: { key: invoiceKey },
        },
      });
      const cartId = extractId(cart);
      if (!cartId) throw new Error("Melhor Envio não retornou o identificador do frete.");
      const saved = await updateOrder(order.id, "creating_cart", {
        shipping_status: "in_cart",
        shipping_cart_id: cartId,
        shipping_payload: { invoice_key: invoiceKey, cart: cart },
      });
      if (!saved) throw new Error("O frete foi criado, mas o sistema não conseguiu registrar o identificador. Verifique o carrinho Melhor Envio antes de continuar.");
      order.shipping_status = "in_cart";
      order.shipping_cart_id = cartId;
      order.shipping_payload = { invoice_key: invoiceKey, cart };
    }

    if (order.shipping_status === "creating_cart") {
      return errorResponse("A criação do frete ficou sem confirmação. Confira o carrinho no Melhor Envio antes de alterar o status ou tentar novamente.", 409);
    }
    if (order.shipping_status === "checkout_pending") {
      return errorResponse("A compra do frete está sem confirmação. Verifique a carteira e os pedidos no Melhor Envio antes de tentar novamente.", 409);
    }
    if (order.shipping_status === "generating_label") {
      return errorResponse("A geração da etiqueta está sem confirmação. Verifique o Melhor Envio antes de continuar.", 409);
    }
    if (order.shipping_status === "printing_label") {
      return errorResponse("A impressão da etiqueta está sem confirmação. Verifique o Melhor Envio antes de continuar.", 409);
    }

    const storedInvoiceKey = String(order.shipping_payload?.invoice_key || "");
    if (storedInvoiceKey && storedInvoiceKey !== invoiceKey) {
      return errorResponse("A chave NF-e deste pedido não pode ser alterada durante a geração da etiqueta.", 409);
    }
    if (order.shipping_status === "in_cart") {
      const claimed = await updateOrder(order.id, "in_cart", { shipping_status: "checkout_pending" });
      if (!claimed) return errorResponse("Outro processo já iniciou a compra deste frete.", 409);
      const checkout = await melhorEnvioRequest<{ purchase?: { status?: string } }>(
        config,
        token,
        "/api/v2/me/shipment/checkout",
        {
        orders: [order.shipping_cart_id],
        },
      );
      if (checkout.purchase?.status !== "paid") {
        throw new Error("O Melhor Envio não confirmou o pagamento do frete. Verifique a carteira e o pedido no provedor.");
      }
      const saved = await updateOrder(order.id, "checkout_pending", { shipping_status: "purchased" });
      if (!saved) throw new Error("Frete comprado, mas o sistema não conseguiu confirmar o status. Verifique o Melhor Envio antes de continuar.");
      order.shipping_status = "purchased";
    }

    if (order.shipping_status === "purchased") {
      const claimed = await updateOrder(order.id, "purchased", { shipping_status: "generating_label" });
      if (!claimed) return errorResponse("Outro processo já está gerando esta etiqueta.", 409);
      const generated = await melhorEnvioRequest<unknown>(config, token, "/api/v2/me/shipment/generate", {
        orders: [order.shipping_cart_id],
      });
      const generatedOrders = generated && typeof generated === "object"
        ? generated as Record<string, { status?: boolean; message?: string }>
        : {};
      const generatedOrder = generatedOrders[String(order.shipping_cart_id)];
      if (generatedOrder?.status !== true) {
        throw new Error(generatedOrder?.message || "O Melhor Envio não confirmou a geração da etiqueta.");
      }
      const labelId = extractId(generated) || order.shipping_cart_id;
      const saved = await updateOrder(order.id, "generating_label", {
        shipping_status: "generated",
        shipping_label_id: labelId,
        shipping_payload: { ...order.shipping_payload, generated },
      });
      if (!saved) throw new Error("Etiqueta gerada, mas o sistema não conseguiu registrar o resultado. Verifique o Melhor Envio.");
      order.shipping_status = "generated";
      order.shipping_label_id = labelId;
      order.shipping_payload = { ...order.shipping_payload, generated };
    }

    if (order.shipping_status === "generated") {
      const claimed = await updateOrder(order.id, "generated", { shipping_status: "printing_label" });
      if (!claimed) return errorResponse("Outro processo já está preparando a impressão.", 409);
      const printResult = await melhorEnvioRequest<Record<string, unknown>>(config, token, "/api/v2/me/shipment/print", {
        orders: [order.shipping_label_id || order.shipping_cart_id],
      });
      const labelUrl = typeof printResult.url === "string"
        ? printResult.url
        : typeof printResult.link === "string"
        ? printResult.link
        : "";
      if (!labelUrl || !labelUrl.startsWith("https://")) {
        await updateOrder(order.id, "printing_label", {
          shipping_status: "generated",
          shipping_payload: { ...order.shipping_payload, print: printResult },
        });
        return errorResponse("Etiqueta gerada, mas o Melhor Envio não retornou um link de impressão. Confira a conta e tente novamente.", 502);
      }
      const saved = await updateOrder(order.id, "printing_label", {
        shipping_status: "generated",
        label_url: labelUrl,
        shipping_payload: { ...order.shipping_payload, print: printResult },
      });
      if (!saved) throw new Error("Link da etiqueta não foi salvo no pedido.");
      return jsonResponse({ label_url: labelUrl, shipping_status: "generated" });
    }

    const latest = await rest(
      `outlet_pedidos_online?id=eq.${encodeURIComponent(order.id)}&select=label_url,shipping_status&limit=1`,
    ) as Array<{ label_url: string | null; shipping_status: string }>;
    if (latest?.[0]?.label_url) return jsonResponse(latest[0]);
    return errorResponse("Não foi possível concluir a geração da etiqueta. Confira o status no Melhor Envio.", 409);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao criar etiqueta Melhor Envio.";
    console.error("Erro no fluxo de etiqueta Melhor Envio:", message);
    const status = /sessão|administrativa|autorização/i.test(message) ? 401 : 502;
    return errorResponse(message, status);
  }
});
