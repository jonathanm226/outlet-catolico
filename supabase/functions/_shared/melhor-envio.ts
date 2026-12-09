import { getSecret, saveSecret } from "./integration.ts";

export type Sender = {
  name: string;
  email: string;
  phone: string;
  document: string;
  company_document: string;
  state_register: string;
  address: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  postal_code: string;
  state_abbr: string;
};

export type MelhorEnvioConfig = {
  client_id: string;
  client_secret: string;
  environment: "sandbox" | "production";
  origin_postal_code: string;
  support_email: string;
  sender: Sender;
};

type OAuthToken = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
};

export type ShippingProduct = {
  id: string;
  nome: string;
  quantity: number;
  unitary_value: number;
  weight_kg: number;
  comprimento_cm: number;
  largura_cm: number;
  altura_cm: number;
};

type QuotedPackage = {
  format: string;
  height: number;
  width: number;
  length: number;
  weight: number;
  insurance_value: number;
};

export function melhorEnvioBase(environment: "sandbox" | "production") {
  return environment === "sandbox"
    ? "https://sandbox.melhorenvio.com.br"
    : "https://melhorenvio.com.br";
}

export async function exchangeToken(config: MelhorEnvioConfig, payload: Record<string, string>) {
  const response = await fetch(`${melhorEnvioBase(config.environment)}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: config.client_id,
      client_secret: config.client_secret,
      redirect_uri: `${Deno.env.get("SUPABASE_URL")}/functions/v1/melhor-envio-oauth`,
      ...payload,
    }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(typeof data.message === "string" ? data.message : "Não foi possível autorizar a conta Melhor Envio.");
  }
  return data as { access_token: string; refresh_token: string; expires_in: number };
}

export async function getMelhorEnvioAccessToken(config: MelhorEnvioConfig) {
  const saved = await getSecret<OAuthToken>("melhor_envio_oauth");
  if (!saved) throw new Error("Conecte primeiro uma conta do Melhor Envio.");
  if (saved.secret.expires_at > Date.now() + 60_000) return saved.secret.access_token;
  if (!saved.secret.refresh_token) throw new Error("A autorização do Melhor Envio expirou. Conecte a conta novamente.");
  const refreshed = await exchangeToken(config, {
    grant_type: "refresh_token",
    refresh_token: saved.secret.refresh_token,
  });
  const token: OAuthToken = {
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token || saved.secret.refresh_token,
    expires_at: Date.now() + Number(refreshed.expires_in || 0) * 1000,
  };
  await saveSecret("melhor_envio_oauth", token);
  return token.access_token;
}

export async function melhorEnvioRequest<T>(
  config: MelhorEnvioConfig,
  token: string,
  endpoint: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  const response = await fetch(`${melhorEnvioBase(config.environment)}${endpoint}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "User-Agent": `Outlet Catolico (${config.support_email})`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }
  if (!response.ok) {
    const message = typeof data === "object" && data && "message" in data
      ? String((data as { message: unknown }).message)
      : `Falha no Melhor Envio (${response.status}).`;
    throw new Error(message);
  }
  return data as T;
}

export function buildShipmentProducts(products: ShippingProduct[]) {
  return products.map((product) => ({
    name: product.nome,
    quantity: String(product.quantity),
    unitary_value: String(product.unitary_value),
  }));
}

export function buildQuoteProducts(products: ShippingProduct[]) {
  return products.map((product) => ({
    id: product.id,
    width: Math.ceil(product.largura_cm),
    height: Math.ceil(product.altura_cm),
    length: Math.ceil(product.comprimento_cm),
    weight: product.weight_kg,
    insurance_value: product.unitary_value,
    quantity: product.quantity,
  }));
}

export function normalizeRates(data: unknown) {
  const services = Array.isArray(data) ? data : [];
  const rates: Array<Record<string, unknown>> = [];
  for (const item of services) {
    if (!item || typeof item !== "object") continue;
    const service = item as Record<string, unknown>;
    const company = service.company && typeof service.company === "object"
      ? service.company as Record<string, unknown>
      : {};
    const companyName = String(company.name || "Transportadora");
    const price = Number(service.custom_price ?? service.price);
    const id = Number(service.id);
    const packages: QuotedPackage[] = [];
    if (Array.isArray(service.packages)) {
      for (const value of service.packages) {
        if (!value || typeof value !== "object") continue;
        const pack = value as Record<string, unknown>;
        const dimensions = pack.dimensions && typeof pack.dimensions === "object"
          ? pack.dimensions as Record<string, unknown>
          : {};
        const normalized: QuotedPackage = {
          format: String(pack.format || "box"),
          height: Number(dimensions.height),
          width: Number(dimensions.width),
          length: Number(dimensions.length),
          weight: Number(pack.weight),
          insurance_value: Number(pack.insurance_value),
        };
        const dimensionsAndWeight = [
          normalized.height,
          normalized.width,
          normalized.length,
          normalized.weight,
          normalized.insurance_value,
        ];
        if (dimensionsAndWeight.every(Number.isFinite)
          && normalized.height > 0 && normalized.width > 0 && normalized.length > 0 && normalized.weight > 0) {
          packages.push(normalized);
        }
      }
    }
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(id) || id < 1 || packages.length === 0) continue;
    if (/azul cargo/i.test(companyName)) continue;
    if (/correios|j.?t|loggi/i.test(companyName) && packages.length > 1) continue;
    rates.push({
      service_id: id,
      company_name: companyName,
      service_name: String(service.name || "Serviço"),
      price: Math.round(price * 100) / 100,
      delivery_days: Number(service.custom_delivery_time ?? service.delivery_time ?? 0),
      packages,
    });
  }
  return rates;
}

export async function quoteShipping(
  config: MelhorEnvioConfig,
  token: string,
  postalCode: string,
  products: ShippingProduct[],
) {
  if (!products.length) throw new Error("Adicione ao menos um produto para calcular o frete.");
  const response = await melhorEnvioRequest<unknown>(config, token, "/api/v2/me/shipment/calculate", {
    from: { postal_code: config.origin_postal_code },
    to: { postal_code: postalCode },
    products: buildQuoteProducts(products),
    options: { receipt: false, own_hand: false },
  });
  return normalizeRates(response);
}
