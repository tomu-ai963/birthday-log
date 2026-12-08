// 公開用ビルド（tools/build-site.mjs）の CSP ハッシュ計算の確認
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inlineHashes } from '../tools/build-site.mjs';

test('src 属性のある script は数えず、インラインだけハッシュを作る', () => {
  const html = '<script src="a.js"></script><script id="core">x()</script><style>a{}</style>';
  const { scripts, styles } = inlineHashes(html);
  assert.equal(scripts.length, 1);
  assert.equal(styles.length, 1);
});

test('CRLF と LF で同じハッシュになる（ブラウザは改行を LF に揃えてから照合する）', () => {
  const lf = '<script>\nconst a = 1;\n</script><style>\nb{}\n</style>';
  assert.deepEqual(inlineHashes(lf.replace(/\n/g, '\r\n')), inlineHashes(lf));
});

test('既知の中身のハッシュが CSP の形式どおりになる', () => {
  // printf 'alert(1)' | openssl dgst -sha256 -binary | base64
  assert.deepEqual(inlineHashes('<script>alert(1)</script>').scripts, ["'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='"]);
});

test('index.html のインライン（script 2 つ: core・本体／style 1 つ）を全部拾う', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const { scripts, styles } = inlineHashes(html);
  assert.equal(scripts.length, 2);
  assert.equal(styles.length, 1);
});
