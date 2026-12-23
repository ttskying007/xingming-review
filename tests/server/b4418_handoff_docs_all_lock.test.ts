/**
 * B4418 —— **交接文档不止一份**：b4400 只盯 `交接_20261114_B4390-B4399.md`
 *
 * 本仓已有 5+ 份交接文档。如果新鲜度锁只覆盖其中一份，其余文档里的
 * "可复跑命令 / 脚本路径"照样会过期，且**没有人会发现**（B4366：文档最大风险是过期）。
 *
 * 判据（对所有 `docs/交接_*.md` 生效）：
 *  ① 文档里出现的 `npm run xxx` 必须在 `package.json` 存在；
 *  ② 文档里出现的 `scripts/*.mjs` 路径必须存在；
 *  ③ 文档提到的 `tests/**\/*.test.ts` 必须存在；
 *  ④ **反证**：往任意文档副本里塞一条假命令必须能被判出来（复刻①的判据）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const DOCS = fs.readdirSync('docs')
  .filter((f) => f.startsWith('交接_') && f.endsWith('.md'))
  .map((f) => path.join('docs', f));

describe('B4418 全部交接文档新鲜度', () => {
  it('① 每份交接文档里的 npm 入口都真实存在', () => {
    const bad: Array<{ doc: string; name: string }> = [];
    for (const doc of DOCS) {
      const text = fs.readFileSync(doc, 'utf8');
      for (const m of text.matchAll(/npm run ([a-z0-9:\-_]+)/gi)) {
        const name = m[1];
        if (!pkg.scripts[name]) bad.push({ doc, name });
      }
    }
    expect(bad).toEqual([]);
    expect(DOCS.length).toBeGreaterThanOrEqual(4);
  });

  it('② 脚本路径都存在', () => {
    const bad: string[] = [];
    for (const doc of DOCS) {
      const text = fs.readFileSync(doc, 'utf8');
      for (const m of text.matchAll(/scripts\/[A-Za-z0-9_\-./]+\.mjs/g)) {
        if (!fs.existsSync(m[0])) bad.push(`${doc}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('③ 提到的锁文件都存在', () => {
    const bad: string[] = [];
    for (const doc of DOCS) {
      const text = fs.readFileSync(doc, 'utf8');
      /**
       * B4468 —— **`.tsx` 不能被截成 `.ts`**。
       *
       * 现场（2026-11-16 写交接文档时）：文档里写 `tests/components/b4464_register_button_blockers_lock.test.tsx`，
       * 旧正则 `\.test\.(?:ts|tsx)` 先匹配到 `.test.ts`（文件不存在）⇒ 锁红，而文档其实是对的。
       * 同族：B4353（扫描器噪声把合法路径判违规）、B4354（正则不带 query 导致判据静默失效）——
       * **判据自身的"匹配范围"错了，结论就会指向错误的地方**。
       */
      for (const m of text.matchAll(/tests\/[A-Za-z0-9_\-/]+\.test\.(?:tsx|ts)(?![A-Za-z0-9])/g)) {
        if (!fs.existsSync(m[0])) bad.push(`${doc}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  /**
   * ⑤ 反证（B4468）：`*.test.tsx` 必须整体匹配，且**真的存在的 tsx 文件不得被判违规**；
   * 同时"不存在"的 tsx 必须被抓到（否则这条修正会把判据放宽成永远绿）。
   */
  it('⑤ 反证：tsx 文件名被完整匹配（不会截成 .ts）', () => {
    const real = 'tests/components/b4464_register_button_blockers_lock.test.tsx';
    expect(fs.existsSync(real)).toBe(true);
    const hits = [...(`见 ${real}
`.matchAll(/tests\/[A-Za-z0-9_\-/]+\.test\.(?:tsx|ts)(?![A-Za-z0-9])/g))].map((m) => m[0]);
    expect(hits).toEqual([real]);                       // 不能是 `.test.ts`
    const missing = 'tests/components/definitely_missing_lock.test.tsx';
    const hits2 = [...(`见 ${missing}
`.matchAll(/tests\/[A-Za-z0-9_\-/]+\.test\.(?:tsx|ts)(?![A-Za-z0-9])/g))].map((m) => m[0]);
    expect(hits2).toEqual([missing]);                   // 不存在的仍会被抓到
    expect(fs.existsSync(hits2[0])).toBe(false);
  });

  it('④ 反证：塞一条不存在的命令必须被抓到', () => {
    const doc = DOCS[0];
    const drift = fs.readFileSync(doc, 'utf8') + '\nnpm run definitely-not-a-real-script\n';
    const bad = [...drift.matchAll(/npm run ([a-z0-9:\-_]+)/gi)]
      .map((m) => m[1]).filter((n) => !pkg.scripts[n]);
    expect(bad).toContain('definitely-not-a-real-script');
  });
});
