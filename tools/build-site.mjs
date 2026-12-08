// 公開するファイルだけを dist/ に集める（wrangler.jsonc の build.command から呼ばれる）。
// 一覧に書いたものだけが公開される。新しいファイルやフォルダを公開するときはここに足す。
//
// index.html にはインラインの <script>（core・本体）と <style> があるので、その SHA-256 を計算して
// _headers の差し込み口に入れる。index.html を編集してもビルドのたびに計算し直すので、ハッシュを手で直す必要はない。
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = join(ROOT, 'dist');
const PUBLIC_FILES = ['index.html', 'manifest.webmanifest', 'sw.js', 'icons'];
const SCRIPT_PLACEHOLDER = '{{INLINE_SCRIPT_HASHES}}';
const STYLE_PLACEHOLDER = '{{INLINE_STYLE_HASHES}}';

function sha256(text) {
  return `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;
}

/**
 * インラインの <script>（src 属性なし）と <style> の中身から CSP の 'sha256-…' を作る。
 * ブラウザは HTML を読むときに改行を LF に揃えてから照合するので、ここでも揃える
 * （core.autocrlf=true の checkout では作業ツリーの index.html が CRLF になるため）。
 */
export function inlineHashes(html) {
  const normalized = html.replace(/\r\n?/g, '\n');
  const scripts = [];
  for (const m of normalized.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(m[1])) continue;
    scripts.push(sha256(m[2]));
  }
  const styles = [];
  for (const m of normalized.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    styles.push(sha256(m[1]));
  }
  return { scripts, styles };
}

function fillOnce(template, placeholder, value) {
  const occurrences = template.split(placeholder).length - 1;
  if (occurrences !== 1) {
    throw new Error(`_headers の ${placeholder} は 1 か所だけにする（いま ${occurrences} か所）`);
  }
  return template.replace(placeholder, value);
}

async function build() {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  for (const file of PUBLIC_FILES) {
    await cp(join(ROOT, file), join(DIST, file), { recursive: true });
  }

  const { scripts, styles } = inlineHashes(await readFile(join(ROOT, 'index.html'), 'utf8'));
  let headers = await readFile(join(ROOT, '_headers'), 'utf8');
  headers = fillOnce(headers, SCRIPT_PLACEHOLDER, scripts.join(' '));
  headers = fillOnce(headers, STYLE_PLACEHOLDER, styles.join(' '));
  await writeFile(join(DIST, '_headers'), headers);

  console.log(`dist/ に ${PUBLIC_FILES.length} 件（フォルダを含む）と _headers を配置しました（script ${scripts.length} 件・style ${styles.length} 件のハッシュ）`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await build();
}
