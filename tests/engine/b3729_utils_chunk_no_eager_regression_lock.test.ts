/**
 * B3729 锁：**纯前端小工具必须显式归 app-core**，否则会被卷进大 chunk 把首屏拖垮
 *
 * 事故（我自己造成的）：B3724/B3725 让 `src/utils/error_fingerprint.ts` 同时被
 * `useAnalysis`（entry 链）与多个风水面板引用 → rollup 把它放进"首个引用它的 chunk"= `engine-fengshui`
 * → **entry 静态引 engine-fengshui** → 整个引擎级联变首屏 eager：
 *   TRUE eager **7 chunk 0.68MB → 19 chunk 10.57MB**
 *   （engine-bazi / engine-ziwei / engine-qizheng / engine-qimen / fengshui-passages-data / three-vendor 全进首屏）
 * 与 B2970 的 `utils/logger` 完全同款，处方也相同：manualChunks 里显式指定。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const VITE = () => fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');

describe('B3729 app-core 归属', () => {
  it('锁1：error_fingerprint / birth_input_guard 都显式归 app-core', () => {
    const s = VITE();
    expect(s).toContain("if (idNorm.includes('/src/utils/error_fingerprint')) return 'app-core';");
    expect(s).toContain("if (idNorm.includes('/src/utils/birth_input_guard')) return 'app-core';");
  });

  it('锁2：注释里写明"不归 app-core 会怎样"（防后人删规则）', () => {
    const s = VITE();
    expect(s).toContain('19 chunk 10.57MB');
    expect(s).toContain('engine-fengshui');
  });

  it('锁3：构建产物里这两个工具**不在** engine-* chunk 内（内容级证据）', () => {
    const assets = path.join(process.cwd(), 'dist', 'assets');
    if (!fs.existsSync(assets)) return;   // 未构建时跳过（CI 会先 build）
    // 注意：`dist/assets` 会**保留 7 天内的旧产物**（merge_retained_assets），
    // 旧的 engine-fengshui chunk 里当然还有这段字符串。只看**本次构建**产出的文件。
    const indexMtime = fs.statSync(path.join(process.cwd(), 'dist', 'index.html')).mtimeMs;
    const bad: string[] = [];
    for (const f of fs.readdirSync(assets)) {
      if (!f.endsWith('.js') || !f.startsWith('engine-')) continue;
      const p = path.join(assets, f);
      if (fs.statSync(p).mtimeMs < indexMtime - 120_000) continue;   // 旧一代产物，跳过
      const src = fs.readFileSync(p, 'utf8');
      if (src.includes('过程出现异常（已记录）')) bad.push(f);
    }
    expect(bad).toEqual([]);
  });
});
