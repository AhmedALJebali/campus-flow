#!/usr/bin/env node
// Creates the Storage objects behind the seeded `files` rows and chat image, so
// every seeded file can actually be opened and downloaded.
//
// Content is sample content: PDFs, CSVs and HTML are generated per file (with the
// file and task name); .doc/.ppt use the templates in supabase/seed-files.
// Uploaded files in the running app are stored exactly as uploaded.
//
// Local:  node scripts/seed-storage.mjs            (writes .local-storage + storage.objects)
// Hosted: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/seed-storage.mjs
//         (server-side only; never put the service role key in a VITE_* variable)
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOSTED_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hosted = Boolean(HOSTED_URL && SERVICE_KEY);

// ------------------------------------------------------------- content
function pdf(title, lines) {
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, '?');
  const text = [
    'BT /F1 24 Tf 72 760 Td (' + esc(title) + ') Tj ET',
    ...lines.map((l, i) => `BT /F1 12 Tf 72 ${720 - i * 18} Td (${esc(l)}) Tj ET`),
  ].join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out);
}

const htmlEscape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

async function contentFor(file) {
  const context = file.task_title ? `Task: ${file.task_title}` : 'Not attached to a task';
  switch (file.extension) {
    case 'pdf':
      return pdf(file.name, ['Zidio sample document.', context, 'Created by the database seed.']);
    case 'csv':
      return Buffer.from(`file,task,note\n"${file.name}","${file.task_title ?? ''}","Sample data created by the database seed"\n`);
    case 'html':
      return Buffer.from(
        `<!doctype html><meta charset="utf-8"><title>${htmlEscape(file.name)}</title>` +
          `<h1>${htmlEscape(file.name)}</h1><p>${htmlEscape(context)}</p><p>Sample content created by the database seed.</p>`,
      );
    case 'doc':
    case 'ppt':
      return readFile(join(root, 'supabase/seed-files', `sample.${file.extension}`));
    default:
      throw new Error(`No sample content for .${file.extension}`);
  }
}

// ------------------------------------------------------------- targets
async function putLocal(client, bucket, name, data, mime) {
  const path = join(root, '.local-storage', bucket, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
  await client.query(
    `insert into storage.objects (bucket_id, name, metadata)
     values ($1, $2, jsonb_build_object('mimetype', $3::text, 'size', $4::bigint))
     on conflict (bucket_id, name) do update set metadata = excluded.metadata`,
    [bucket, name, mime, data.length],
  );
}

async function putHosted(bucket, name, data, mime) {
  const encoded = name.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${HOSTED_URL}/storage/v1/object/${bucket}/${encoded}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY, 'content-type': mime, 'x-upsert': 'true' },
    body: data,
  });
  if (!res.ok) throw new Error(`Upload ${bucket}/${name} failed: ${res.status} ${await res.text()}`);
}

async function rest(path, init = {}) {
  const res = await fetch(`${HOSTED_URL}/rest/v1/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY, 'content-type': 'application/json', ...init.headers },
  });
  if (!res.ok) throw new Error(`REST ${path} failed: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

// ---------------------------------------------------------------- main
async function main() {
  let client;
  let files;
  let attachments;
  if (hosted) {
    const rows = await rest('files?select=id,name,extension,mime_type,object_name,bucket_id,task_id');
    const tasks = await rest('tasks?select=id,title');
    const titles = new Map(tasks.map((t) => [t.id, t.title]));
    files = rows.map((r) => ({ ...r, task_title: titles.get(r.task_id) ?? null }));
    attachments = await rest('messages?select=attachment_path&attachment_path=not.is.null');
  } else {
    client = new pg.Client({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres@localhost:54322/zidio' });
    await client.connect();
    files = (
      await client.query(`select f.id, f.name, f.extension, f.mime_type, f.object_name, f.bucket_id, t.title as task_title
                          from public.files f left join public.tasks t on t.id = f.task_id`)
    ).rows;
    attachments = (await client.query('select attachment_path from public.messages where attachment_path is not null')).rows;
  }

  let count = 0;
  for (const f of files) {
    const data = await contentFor(f);
    if (hosted) {
      await putHosted(f.bucket_id, f.object_name, data, f.mime_type);
      await rest(`files?id=eq.${f.id}`, { method: 'PATCH', body: JSON.stringify({ size_bytes: data.length }) });
    } else {
      await putLocal(client, f.bucket_id, f.object_name, data, f.mime_type);
      await client.query('update public.files set size_bytes = $2 where id = $1', [f.id, data.length]);
    }
    count++;
  }

  const chatImage = await readFile(join(root, 'supabase/seed-files/chat-dashboard-laptop.jpg'));
  for (const { attachment_path } of attachments) {
    if (hosted) await putHosted('message-attachments', attachment_path, chatImage, 'image/jpeg');
    else await putLocal(client, 'message-attachments', attachment_path, chatImage, 'image/jpeg');
    count++;
  }

  await client?.end();
  console.log(`seed-storage: ${count} objects written (${hosted ? 'hosted' : 'local'})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
