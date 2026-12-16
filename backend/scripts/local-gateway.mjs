#!/usr/bin/env node
// Local development gateway that mimics the Supabase API surface the app uses:
//   /rest/v1/*     → proxied to a local PostgREST (the same server Supabase runs)
//   /storage/v1/*  → a minimal Storage API: upload, signed URLs, download.
//                    It writes storage.objects as the `anon` role, so the real
//                    RLS policies and bucket limits from the migrations apply.
// Realtime is not emulated; the app falls back to polling when it is missing.
//
// LOCAL ONLY. A hosted Supabase project provides the real services.
//
// Usage: node scripts/local-gateway.mjs   (expects Postgres on 54322)
//   Env: GATEWAY_PORT=54321 POSTGREST_PORT=54330 PGDATABASE=zidio

import { createServer, request as httpRequest } from 'node:http';
import { spawn } from 'node:child_process';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATEWAY_PORT = Number(process.env.GATEWAY_PORT ?? 54321);
const POSTGREST_PORT = Number(process.env.POSTGREST_PORT ?? 54330);
const DB = process.env.PGDATABASE ?? 'zidio';
const DB_URI = `postgres://authenticator@localhost:54322/${DB}`;
export const JWT_SECRET =
  process.env.LOCAL_JWT_SECRET ?? 'local-dev-jwt-secret-with-at-least-32-characters';
const STORAGE_DIR = join(root, '.local-storage');
const POSTGREST_BIN = process.env.POSTGREST_BIN ?? '/opt/postgrest/postgrest';

// ---------------------------------------------------------------- JWT helpers
const b64url = (buf) => Buffer.from(buf).toString('base64url');
export function signJwt(payload, secret = JWT_SECRET) {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
function verifyJwt(token) {
  const [head, body, sig] = String(token ?? '').split('.');
  if (!head || !body || !sig) return null;
  const expected = createHmac('sha256', JWT_SECRET).update(`${head}.${body}`).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (payload.exp && payload.exp < Date.now() / 1000) return null;
  return payload;
}
export const ANON_KEY = signJwt({ role: 'anon', iss: 'zidio-local', iat: 1767225600, exp: 2082758400 });

// ------------------------------------------------------------------ PostgREST
function startPostgrest() {
  const child = spawn(POSTGREST_BIN, [], {
    env: {
      ...process.env,
      PGRST_DB_URI: DB_URI,
      PGRST_DB_SCHEMAS: 'public',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_DB_EXTRA_SEARCH_PATH: 'public,extensions',
      PGRST_JWT_SECRET: JWT_SECRET,
      PGRST_SERVER_PORT: String(POSTGREST_PORT),
      PGRST_DB_MAX_ROWS: '1000',
      PGRST_LOG_LEVEL: 'warn',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  child.on('exit', (code) => {
    console.error(`PostgREST exited with code ${code}`);
    process.exit(1);
  });
  process.on('exit', () => child.kill());
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
}

// --------------------------------------------------------------------- utils
const pool = new pg.Pool({ connectionString: `postgres://postgres@localhost:54322/${DB}`, max: 5 });
// Idle connections are terminated when the database is reset; log instead of crashing.
pool.on('error', (err) => console.error('[gateway] idle database connection closed:', err.message));

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    'authorization, apikey, content-type, x-client-info, x-upsert, prefer, range, accept-profile, content-profile, cache-control',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD',
  'access-control-expose-headers': 'content-range, content-location, location',
};

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    ...CORS,
    ...(isJson ? { 'content-type': 'application/json' } : {}),
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}
const storageError = (res, status, message) =>
  send(res, status, { statusCode: String(status), error: message, message });

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

/** Runs a query as the anon role so RLS on storage.objects applies. */
async function asAnon(sql, params) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local role anon');
    const result = await client.query(sql, params);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function signToken(bucket, path, exp) {
  return createHmac('sha256', JWT_SECRET).update(`${bucket}/${path}:${exp}`).digest('base64url');
}

function requireApiKey(req) {
  const auth = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  return verifyJwt(auth ?? req.headers.apikey);
}

// ------------------------------------------------------------------- storage
async function handleStorage(req, res, url) {
  const parts = url.pathname.replace(/^\/storage\/v1\//, '').split('/').map(decodeURIComponent);

  // GET /storage/v1/object/sign/:bucket/:path?token=...  (download via signed URL)
  if (req.method === 'GET' && parts[0] === 'object' && parts[1] === 'sign') {
    const [bucket, ...rest] = parts.slice(2);
    const path = rest.join('/');
    const [exp, token] = String(url.searchParams.get('token') ?? '').split('.');
    if (!exp || !token || Number(exp) < Date.now() / 1000 || token !== signToken(bucket, path, exp)) {
      return storageError(res, 400, 'Invalid or expired signature');
    }
    const file = join(STORAGE_DIR, bucket, path);
    if (!existsSync(file)) return storageError(res, 404, 'Object not found');
    const { rows } = await pool.query(
      'select metadata from storage.objects where bucket_id = $1 and name = $2',
      [bucket, path],
    );
    const mime = rows[0]?.metadata?.mimetype ?? 'application/octet-stream';
    const download = url.searchParams.has('download');
    return send(res, 200, await readFile(file), {
      'content-type': mime,
      'cache-control': 'private, max-age=3600',
      ...(download ? { 'content-disposition': `attachment; filename="${path.split('/').pop()}"` } : {}),
    });
  }

  if (!requireApiKey(req)) return storageError(res, 401, 'Invalid API key');

  // POST /storage/v1/object/sign/:bucket  {expiresIn, paths}  (batch)
  // POST /storage/v1/object/sign/:bucket/:path  {expiresIn}
  if (req.method === 'POST' && parts[0] === 'object' && parts[1] === 'sign') {
    const [bucket, ...rest] = parts.slice(2);
    const body = JSON.parse((await readBody(req)).toString() || '{}');
    const expiresIn = Math.min(Number(body.expiresIn ?? 3600), 60 * 60 * 24 * 7);
    const paths = rest.length ? [rest.join('/')] : (body.paths ?? []);
    const { rows } = await asAnon(
      'select name from storage.objects where bucket_id = $1 and name = any($2::text[])',
      [bucket, paths],
    );
    const visible = new Set(rows.map((r) => r.name));
    const exp = Math.floor(Date.now() / 1000) + expiresIn;
    const results = paths.map((p) => {
      if (!visible.has(p)) return { path: p, error: 'Object not found', signedURL: null };
      // Like Supabase Storage, return the raw path: supabase-js applies encodeURI itself.
      return {
        path: p,
        error: null,
        signedURL: `/object/sign/${bucket}/${p}?token=${exp}.${signToken(bucket, p, exp)}`,
      };
    });
    if (rest.length) {
      if (results[0].error) return storageError(res, 404, results[0].error);
      return send(res, 200, { signedURL: results[0].signedURL });
    }
    return send(res, 200, results);
  }

  // POST /storage/v1/object/:bucket/:path  (upload; multipart or raw body)
  if (req.method === 'POST' && parts[0] === 'object') {
    const [bucket, ...rest] = parts.slice(1);
    const path = rest.join('/');
    const raw = await readBody(req);
    let data = raw;
    let mime = req.headers['content-type'] ?? 'application/octet-stream';
    if (mime.startsWith('multipart/form-data')) {
      const form = await new Request('http://local/upload', {
        method: 'POST',
        headers: { 'content-type': mime },
        body: raw,
      }).formData();
      const file = [...form.values()].find((v) => typeof v === 'object');
      if (!file) return storageError(res, 400, 'No file in form data');
      data = Buffer.from(await file.arrayBuffer());
      mime = file.type || 'application/octet-stream';
    }
    const { rows: buckets } = await pool.query('select * from storage.buckets where id = $1', [bucket]);
    const b = buckets[0];
    if (!b) return storageError(res, 404, 'Bucket not found');
    if (b.file_size_limit && data.length > Number(b.file_size_limit)) {
      return storageError(res, 413, 'The object exceeded the maximum allowed size');
    }
    if (b.allowed_mime_types?.length && !b.allowed_mime_types.includes(mime.split(';')[0])) {
      return storageError(res, 415, `mime type ${mime} is not supported`);
    }
    try {
      const { rows } = await asAnon(
        `insert into storage.objects (bucket_id, name, metadata)
         values ($1, $2, jsonb_build_object('mimetype', $3::text, 'size', $4::bigint))
         returning id`,
        [bucket, path, mime.split(';')[0], data.length],
      );
      const file = join(STORAGE_DIR, bucket, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, data);
      return send(res, 200, { Key: `${bucket}/${path}`, Id: rows[0].id });
    } catch (err) {
      if (err.code === '23505') return storageError(res, 409, 'The resource already exists');
      if (err.code === '42501') return storageError(res, 403, 'new row violates row-level security policy');
      throw err;
    }
  }

  return storageError(res, 404, 'Not supported by the local storage emulator');
}

// ---------------------------------------------------------------------- REST
function proxyRest(req, res, url) {
  const upstream = httpRequest(
    {
      host: '127.0.0.1',
      port: POSTGREST_PORT,
      method: req.method,
      path: url.pathname.replace(/^\/rest\/v1/, '') + url.search,
      headers: { ...req.headers, host: `127.0.0.1:${POSTGREST_PORT}` },
    },
    (up) => {
      res.writeHead(up.statusCode ?? 502, { ...up.headers, ...CORS });
      up.pipe(res);
    },
  );
  upstream.on('error', (err) => storageError(res, 502, `PostgREST unavailable: ${err.message}`));
  req.pipe(upstream);
}

// -------------------------------------------------------------------- server
export function startGateway() {
  startPostgrest();
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (req.method === 'OPTIONS') return send(res, 204, '');
    try {
      if (url.pathname.startsWith('/rest/v1')) {
        if (!requireApiKey(req)) return send(res, 401, { message: 'Invalid API key' });
        return proxyRest(req, res, url);
      }
      if (url.pathname.startsWith('/storage/v1/')) return await handleStorage(req, res, url);
      if (url.pathname === '/health') return send(res, 200, { ok: true });
      return send(res, 404, { message: 'Not found' });
    } catch (err) {
      console.error(err);
      return storageError(res, 500, 'Internal error');
    }
  });
  server.listen(GATEWAY_PORT, () => {
    console.log(`Local Supabase-compatible gateway on http://localhost:${GATEWAY_PORT}`);
    console.log(`VITE_SUPABASE_URL=http://localhost:${GATEWAY_PORT}`);
    console.log(`VITE_SUPABASE_ANON_KEY=${ANON_KEY}`);
  });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await stat(STORAGE_DIR).catch(() => mkdir(STORAGE_DIR, { recursive: true }));
  startGateway();
}
