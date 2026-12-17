// "My own API" adapters. Runs in the browser; the key goes only to the chosen AI
// service, always in a request header (never in the URL, body, logs or our server).
// Each adapter lists its origin so the report page CSP allows exactly these hosts.
// A transport(url, init) → { status, json } is injected so tests and the example
// mode never touch the network.

export const ADAPTERS = Object.freeze({
  claude: {
    id: 'claude', label: 'Claude (Anthropic)', origin: 'https://api.anthropic.com',
    keyPattern: /^sk-ant-[A-Za-z0-9_-]{8,200}$/, keyHint: 'sk-ant-로 시작',
    models: key => ({ url: 'https://api.anthropic.com/v1/models', init: { method: 'GET', headers: anthropicHeaders(key) } }),
    parseModels: json => (json.data || []).map(m => ({ id: m.id, name: m.display_name || m.id })),
    request: ({ key, model, system, prompt, maxTokens }) => ({ url: 'https://api.anthropic.com/v1/messages', init: { method: 'POST', headers: { ...anthropicHeaders(key), 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: prompt }] }) } }),
    parse: json => (json.content || []).filter(c => c.type === 'text').map(c => c.text).join(''),
  },
  gpt: {
    id: 'gpt', label: 'GPT (OpenAI)', origin: 'https://api.openai.com',
    keyPattern: /^sk-(?!ant-)(proj-)?[A-Za-z0-9_-]{8,200}$/, keyHint: 'sk- 또는 sk-proj-로 시작',
    models: key => ({ url: 'https://api.openai.com/v1/models', init: { method: 'GET', headers: { authorization: 'Bearer ' + key } } }),
    parseModels: json => (json.data || []).map(m => ({ id: m.id, name: m.id })),
    request: ({ key, model, system, prompt, maxTokens }) => ({ url: 'https://api.openai.com/v1/chat/completions', init: { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_completion_tokens: maxTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }) } }),
    parse: json => json.choices?.[0]?.message?.content || '',
  },
  gemini: {
    id: 'gemini', label: 'Gemini (Google)', origin: 'https://generativelanguage.googleapis.com',
    keyPattern: /^AIza[A-Za-z0-9_-]{8,200}$/, keyHint: 'AIza로 시작',
    models: key => ({ url: 'https://generativelanguage.googleapis.com/v1beta/models', init: { method: 'GET', headers: { 'x-goog-api-key': key } } }),
    parseModels: json => (json.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => ({ id: m.name.replace(/^models\//, ''), name: m.displayName || m.name })),
    request: ({ key, model, system, prompt, maxTokens }) => ({ url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, init: { method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } }) } }),
    parse: json => (json.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''),
  },
});

function anthropicHeaders(key) {
  // Direct browser access is an explicit opt-in on Anthropic's side.
  return { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
}

export const ADAPTER_ORIGINS = Object.freeze(Object.values(ADAPTERS).map(a => a.origin));

// Anything shaped like one of these keys. Used to refuse keys that reach our server by mistake.
const KEY_LIKE = /sk-ant-[A-Za-z0-9_-]{8,}|sk-(?:proj-)?[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{20,}/;
export const looksLikeApiKey = text => KEY_LIKE.test(String(text ?? ''));

export function checkKey(service, key) {
  const adapter = ADAPTERS[service];
  if (!adapter) return { ok: false, message: 'AI 서비스를 골라 주세요.' };
  if (!adapter.keyPattern.test(String(key || '').trim())) return { ok: false, message: `${adapter.label} 키 형식이 아닙니다 (${adapter.keyHint}).` };
  return { ok: true };
}

// Service errors are reported without the request, headers or key.
function serviceError(adapter, status) {
  const reason = status === 401 || status === 403 ? '키가 올바르지 않거나 권한이 없습니다.' : status === 429 ? '요청 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요.' : status === 402 ? '결제 또는 크레딧을 확인해 주세요.' : `응답 오류(${status})가 났습니다.`;
  return Object.assign(new Error(`${adapter.label}: ${reason}`), { status });
}

export async function listModels({ service, key, transport }) {
  const adapter = ADAPTERS[service];
  const { url, init } = adapter.models(key);
  const res = await transport(url, init);
  if (res.status !== 200) throw serviceError(adapter, res.status);
  return adapter.parseModels(res.json);
}

export async function generate({ service, key, model, system, prompt, maxTokens = 2000, transport }) {
  const adapter = ADAPTERS[service];
  const { url, init } = adapter.request({ key, model, system, prompt, maxTokens });
  const res = await transport(url, init);
  if (res.status !== 200) throw serviceError(adapter, res.status);
  const text = adapter.parse(res.json);
  if (!text.trim()) throw Object.assign(new Error(`${adapter.label}: 빈 응답이 왔습니다.`), { status: 502 });
  return text;
}

// The real transport (browser fetch). Credentials are never attached; no referrer.
export const fetchTransport = async (url, init) => {
  const res = await fetch(url, { ...init, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
  return { status: res.status, json: await res.json().catch(() => ({})) };
};
