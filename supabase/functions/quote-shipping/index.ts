import {
  errorResponse,
  getSecret,
  jsonResponse,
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

function validPostalCode(value: unknown) {
  return typeof value === "string" && /^\d{8}$/.test(value.replace(/\D/g, ""));
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return preflightResponse();
  if (request.method !== "POST") return errorResponse("Método não permitido.", 405);
  try {
    const body = await readJson(request);
    if (!validPostalCode(body.postal_code)) return errorResponse("Informe um CEP de destino com 8 dígitos.");
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
      return errorResponse("Lista de produtos inválida.");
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
      `outlet_produtos?id=in.(${ids.join(",")})&select=id,nome,preco,estoque,peso_kg,comprimento_cm,largura_cm,altura_cm`,
    ) as Array<Record<string, unknown>>;
    if (!Array.isArray(products) || products.length !== ids.length) return errorResponse("Um ou mais produtos não estão disponíveis.", 409);
    const items: ShippingProduct[] = products.map((product) => ({
      id: String(product.id),
      nome: String(product.nome || "Produto").slice(0, 100),
      quantity: quantities.get(String(product.id)) || 0,
      unitary_value: Number(product.preco),
      weight_kg: Number(product.peso_kg),
      comprimento_cm: Number(product.comprimento_cm),
      largura_cm: Number(product.largura_cm),
      altura_cm: Number(product.altura_cm),
    }));
    if (items.some((item) => item.quantity < 1 || ![item.weight_kg, item.comprimento_cm, item.largura_cm, item.altura_cm]
      .every((value) => Number.isFinite(value) && value > 0))) {
      return errorResponse("Preencha peso e dimensões válidas em todos os produtos para cotar o frete.", 422);
    }
    const config = await getSecret<MelhorEnvioConfig>("melhor_envio");
    if (!config) return errorResponse("A integração Melhor Envio ainda não está configurada.", 503);
    const token = await getMelhorEnvioAccessToken(config.secret);
    const rates = await quoteShipping(config.secret, token, body.postal_code.replace(/\D/g, ""), items);
    return jsonResponse({ rates });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível calcular o frete.";
    console.error("Erro ao consultar cotação Melhor Envio:", message);
    return errorResponse(message, 502);
  }
});
