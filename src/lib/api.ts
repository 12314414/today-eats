/** API 地址：本地开发走 Vite 代理（/api/*）；部署到 GitHub Pages 时指向 Supabase Edge Functions */
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';
const ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

export function apiUrl(path: '/api/recognize' | '/api/generate-recipes'): string {
  if (!API_BASE) return path;
  // Supabase Functions 路径无 /api 前缀：/functions/v1/recognize
  return API_BASE + path.replace(/^\/api/, '');
}

/** Edge Functions 默认要求 Authorization 头；anon key 本是公开密钥，直接带上 */
export function apiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (API_BASE && ANON_KEY) {
    headers['Authorization'] = `Bearer ${ANON_KEY}`;
    headers['apikey'] = ANON_KEY;
  }
  return headers;
}

/**
 * 带超时的 fetch：网络异常 / 超时统一抛出用户可读的错误文案，
 * 由调用方 catch 后弹 Toast，避免页面白屏。
 */
export async function apiFetch(
  path: '/api/recognize' | '/api/generate-recipes',
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(apiUrl(path), { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('请求超时了，网络开小差了，请稍后再试');
    }
    throw new Error('网络开小差了，请检查网络后重试');
  } finally {
    clearTimeout(timer);
  }
}
