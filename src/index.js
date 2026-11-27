// Eli元气屋 VOA / BBC 专用安全中转 Cloudflare Worker（强 Token + 域名白名单）
// 建议在 Cloudflare Worker 设置 -> 变量和机密 中配置 RELAY_TOKEN 覆盖默认密钥
const DEFAULT_RELAY_TOKEN = '92b885ccb83dd3f4703831281d11aa567fa0d0610d6941a2';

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
];

function isAllowedHost(host) {
  const h = (host || '').toLowerCase().replace(/\.$/, '');
  return ALLOWED_SUFFIXES.some((s) => h === s || h.endsWith('.' + s));
}

export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);
    const token = reqUrl.searchParams.get('token') || '';
    const target = reqUrl.searchParams.get('url') || '';
    const expectedToken = (env && env.RELAY_TOKEN) || DEFAULT_RELAY_TOKEN;

    // 1. 强校验 Token
    if (!token || token !== expectedToken) {
      return new Response('Forbidden', { status: 403 });
    }

    // 2. 校验目标地址与 VOA/BBC 域名白名单（防滥用）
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

    // 3. 转发请求（自动跟随音频 CDN 重定向并流式透传）
    const upstream = await fetch(targetUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EliNewsRelay/1.0)',
      },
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
