// Eli元气屋 VOA / BBC 与 Groq Whisper 专用安全中转 Cloudflare Worker（强 Token + 域名白名单）
// 建议在 Cloudflare Worker 设置 -> 变量和机密 中配置 RELAY_TOKEN 覆盖默认密钥
const DEFAULT_RELAY_TOKEN = '92b85ccb83dd3f4703831281d11aa567fa0d0610d6941a2';

const ALLOWED_SUFFIXES = [
  'voanews.com',
  'voanews.eu',
  'voa.pangea-cms.com',
  'bbci.co.uk',
  'bbc.co.uk',
  'bbc.com',
  'amazonaws.com',
  'cloudfront.net',
  'akamaized.net',
  'edgesuite.net',
  'api.groq.com',
];

function isAllowedHost(host) {
  const h = (host || '').toLowerCase().replace(/\.$/, '');
  return ALLOWED_SUFFIXES.some((s) => h === s || h.endsWith('.' + s));
}

export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);
    const token =
      reqUrl.searchParams.get('token') ||
      request.headers.get('x-relay-token') ||
      '';
    const target = reqUrl.searchParams.get('url') || '';
    const expectedToken = (env && env.RELAY_TOKEN) || DEFAULT_RELAY_TOKEN;

    // 1. 强校验 Token
    if (!token || token !== expectedToken) {
      return new Response('Forbidden', { status: 403 });
    }

    // 2. 校验目标地址与域名白名单（防滥用）
    let targetUrl;
    try {
      targetUrl = new URL(target);
    } catch {
      return new Response('Invalid target url', { status: 400 });
    }
    if (
      (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') ||
      !isAllowedHost(targetUrl.hostname)
    ) {
      return new Response('Target host not allowed', { status: 400 });
    }

    // 3. 转发请求（支持 GET 音频/RSS 与 POST 语音转写 multipart/form-data）
    const method = request.method.toUpperCase();
    const outHeaders = new Headers();
    outHeaders.set('User-Agent', 'curl/8.5.0');
    outHeaders.set('Accept', '*/*');

    const auth = request.headers.get('authorization');
    if (auth) outHeaders.set('authorization', auth);

    const contentType = request.headers.get('content-type');
    if (contentType && method !== 'GET' && method !== 'HEAD') {
      outHeaders.set('content-type', contentType);
    }

    const upstream = await fetch(targetUrl.toString(), {
      method,
      redirect: 'follow',
      headers: outHeaders,
      body: method === 'GET' || method === 'HEAD' ? undefined : request.body,
    });

    const headers = new Headers();
    const ct = upstream.headers.get('content-type');
    const cl = upstream.headers.get('content-length');
    if (ct) headers.set('content-type', ct);
    if (cl) headers.set('content-length', cl);

    return new Response(upstream.body, {
      status: upstream.status,
      headers,
    });
  },
};
