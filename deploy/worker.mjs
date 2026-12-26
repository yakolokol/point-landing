const archiveKey = 'POINT-Portable-Windows.zip';
const pagesOrigin = 'https://yakolokol.github.io';
const windowMs = 15 * 60 * 1000;
const allowedSize = 80 * 1024 * 1024;
const encoder = new TextEncoder();
const privateHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};

const json = (data, status = 200) => Response.json(data, {status, headers:privateHeaders});
const hex = buffer => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));

async function equal(left, right) {
  const a = await sha256(left);
  const b = await sha256(right);
  let different = 0;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return different === 0;
}

async function signature(text, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

async function takeAttempt(env, ip, now) {
  const window = Math.floor(now / windowMs);
  const key = 'ip:' + await signature(ip, env.POINT_DOWNLOAD_KEY);
  const increment = `INSERT INTO download_attempts (client, bucket, total) VALUES (?, ?, 1)
    ON CONFLICT(client, bucket) DO UPDATE SET total = MIN(total + 1, 61) RETURNING total`;
  const [client, global] = await env.DB.batch([
    env.DB.prepare(increment).bind(key, window),
    env.DB.prepare(increment).bind('all', window),
    env.DB.prepare('DELETE FROM download_attempts WHERE bucket < ?').bind(window - 1),
  ]);
  return client.results[0].total <= 6 && global.results[0].total <= 60;
}

async function authorize(request, env, url) {
  if (!env.POINT_DOWNLOAD_CODE || !env.POINT_DOWNLOAD_KEY || !env.DB || !env.BUCKET) return json({error:'unavailable'}, 503);
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin && origin !== pagesOrigin) return json({error:'origin'}, 403);
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return json({error:'type'}, 415);
  const header = Number(request.headers.get('content-length'));
  if (!header || header > 64) return json({error:'size'}, 400);
  const code = new URLSearchParams(await request.text()).get('code');
  if (!/^\d{6}$/.test(code ?? '')) return json({error:'code'}, 401);
  const now = Date.now();
  if (!await takeAttempt(env, request.headers.get('CF-Connecting-IP') || 'unknown', now)) return json({error:'rate'}, 429);
  if (!await equal(code, env.POINT_DOWNLOAD_CODE)) return json({error:'code'}, 401);
  if (!await env.BUCKET.head(archiveKey)) return json({error:'unavailable'}, 503);
  const ticket = String(now + 5 * 60 * 1000) + '.' + crypto.randomUUID();
  const token = ticket + '.' + await signature(ticket, env.POINT_DOWNLOAD_KEY);
  return json({url:'/api/portable?ticket=' + token});
}

async function download(env, url) {
  if (!env.POINT_DOWNLOAD_KEY || !env.BUCKET) return json({error:'unavailable'}, 503);
  const token = url.searchParams.get('ticket') || '';
  const match = /^(\d{13}\.[0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(token);
  if (!match || Number(match[1].slice(0,13)) < Date.now() || !await equal(match[2], await signature(match[1], env.POINT_DOWNLOAD_KEY))) {
    return json({error:'ticket'}, 401);
  }
  const archive = await env.BUCKET.get(archiveKey);
  if (!archive) return json({error:'unavailable'}, 503);
  return new Response(archive.body, {headers:{...privateHeaders,
    'Content-Type':'application/zip','Content-Length':String(archive.size),
    'Content-Disposition':'attachment; filename="POINT-Portable-Windows.zip"','Referrer-Policy':'no-referrer',
  }});
}

async function putArchive(request, env) {
  const authorization = request.headers.get('authorization') || '';
  if (!env.POINT_UPLOAD_KEY || !env.BUCKET || !await equal(authorization, 'Bearer ' + env.POINT_UPLOAD_KEY)) return json({error:'not found'}, 404);
  const size = Number(request.headers.get('content-length'));
  if (!Number.isSafeInteger(size) || size < 4 || size > allowedSize) return json({error:'size'}, 413);
  if (request.headers.get('content-type') !== 'application/zip') return json({error:'type'}, 415);
  const archive = await env.BUCKET.put(archiveKey, await request.arrayBuffer(), {httpMetadata:{contentType:'application/zip'}});
  return json({size:archive.size});
}

export function createSite(assets) {
  return {async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/api/download') {
      let response;
      try {
        response = await authorize(request, env, url);
      } catch (error) {
        console.error('POINT authorization failed', error.message);
        response = json({error:'unavailable'}, 503);
      }
      response.headers.set('Vary', 'Origin');
      if (request.headers.get('origin') === pagesOrigin) response.headers.set('Access-Control-Allow-Origin', pagesOrigin);
      return response;
    }
    try {
      if (request.method === 'GET' && url.pathname === '/api/portable') return await download(env, url);
      if (request.method === 'PUT' && url.pathname === '/api/portable') return await putArchive(request, env);
    } catch (error) {
      console.error('POINT archive request failed', error.message);
      return json({error:'unavailable'}, 503);
    }
    const asset = assets[url.pathname === '/' ? '/index.html' : url.pathname];
    if (!asset || !['GET','HEAD'].includes(request.method)) return new Response('Not found', {status:404});
    const [type, base64] = asset;
    const headers = {'Content-Type':type,'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(base64), char => char.charCodeAt(0)), {headers});
  }};
}
