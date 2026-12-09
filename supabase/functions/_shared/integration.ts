const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-request-id, x-signature",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function preflightResponse(methods = "POST, OPTIONS") {
  return new Response("ok", {
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Methods": methods,
    },
  });
}

export function jsonResponse(body: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...headers },
  });
}

export function errorResponse(message: string, status = 400) {
  return jsonResponse({ error: message }, status);
}

export async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new Error("Corpo JSON inválido.");
  }
}

export async function rest(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!response.ok) {
    throw new Error(typeof data === "object" && data && "message" in data
      ? String((data as { message: unknown }).message)
      : `Falha no banco Supabase (${response.status}).`);
  }
  return data;
}

export async function requireAdmin(request: Request) {
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === SERVICE_ROLE_KEY) throw new Error("Sessão administrativa obrigatória.");
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Sessão inválida ou expirada.");
  const user = await response.json();
  const admins = await rest(`outlet_admins?user_id=eq.${encodeURIComponent(user.id)}&select=user_id&limit=1`);
  if (!Array.isArray(admins) || admins.length === 0) throw new Error("Usuário sem autorização administrativa.");
  return user;
}

function encryptionKey() {
  const raw = Deno.env.get("INTEGRATION_ENCRYPTION_KEY");
  if (!raw) throw new Error("Configure o secret INTEGRATION_ENCRYPTION_KEY no Supabase.");
  const bytes = Uint8Array.from(atob(raw), (char) => char.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("INTEGRATION_ENCRYPTION_KEY deve ser uma chave Base64 de 32 bytes.");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptJson(value: unknown) {
  const key = await encryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key, plaintext));
  const combined = new Uint8Array(iv.length + ciphertext.length);
  combined.set(iv);
  combined.set(ciphertext, iv.length);
  return btoa(String.fromCharCode(...combined));
}

export async function decryptJson<T>(value: string): Promise<T> {
  const key = await encryptionKey();
  const combined = Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  if (combined.length <= 12) throw new Error("Credencial cifrada inválida.");
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await key, ciphertext);
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export async function getSecret<T>(provider: string): Promise<{ secret: T; metadata: Record<string, unknown> } | null> {
  const rows = await rest(`outlet_integration_secrets?provider=eq.${encodeURIComponent(provider)}&select=encrypted_value,metadata&limit=1`);
  if (!Array.isArray(rows) || !rows.length) return null;
  const row = rows[0] as { encrypted_value: string; metadata: Record<string, unknown> };
  return { secret: await decryptJson<T>(row.encrypted_value), metadata: row.metadata || {} };
}

export async function saveSecret(provider: string, secret: unknown, metadata: Record<string, unknown> = {}) {
  const encrypted_value = await encryptJson(secret);
  await rest("outlet_integration_secrets?on_conflict=provider", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ provider, encrypted_value, metadata, updated_at: new Date().toISOString() }),
  });
}

export async function deleteSecret(provider: string) {
  await rest(`outlet_integration_secrets?provider=eq.${encodeURIComponent(provider)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

export function supabaseFunctionUrl(name: string) {
  return `${SUPABASE_URL}/functions/v1/${name}`;
}

export function money(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number * 100) / 100 : NaN;
}
