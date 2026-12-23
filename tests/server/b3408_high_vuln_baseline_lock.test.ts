/**
 * B3408：高危依赖基线与「不修项」理由锁
 *
 * 2026-10-21 续 B3407 后的处置：
 *  - `undici` 7.28.0 → **7.30.1**（high，同大版本修复；dem_proxy/tile_proxy 出站直接用 undici，属运行时）
 *  - `postcss` 通过 overrides 锁到 **≥8.5.31**（high，vite 构建链）
 *  - 其余 high 分类记录（**不盲升**）：
 *    · `vite`（≤6.4.3）→ 修复需 7/8 大版本：**构建期工具**，不出现在生产产物，且升级需重跑构建/开发服务器全链路
 *    · `onnxruntime-node` → 修复需 1.30（运行时二进制），需户型 AI 模型兼容性回归后才能升
 *    · `shadcn/ts-morph/@ts-morph/common/fast-glob/micromatch/braces` → 开发脚手架/代码生成链，不随产物发布
 *    · `@modelcontextprotocol/sdk`、`@tiptap/core`、`prosemirror-view`、`adm-zip`、`js-yaml`、`browserslist`、`fast-uri`、`brace-expansion` → 传递依赖，待各自上游释放修复
 *
 * 本锁保证「已修的两个不得回退」，并记录升级判断依据。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
  devDependencies?: Record<string, string>;
  overrides?: Record<string, string>;
};
const ver = (s: string) => (s.match(/\d+(?:\.\d+)*/)?.[0] ?? '0').split('.').map(Number);
const gte = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0, y = b[i] ?? 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return true;
};

describe('B3408 高危依赖基线', () => {
  it('锁1：undici ≥ 7.30.1（运行时出站，同大版本修复）', () => {
    expect(gte(ver(pkg.dependencies.undici), [7, 30, 1])).toBe(true);
  });

  it('锁2：postcss overrides ≥ 8.5.31（构建链）', () => {
    expect(pkg.overrides?.postcss).toBeDefined();
    expect(gte(ver(pkg.overrides!.postcss), [8, 5, 31])).toBe(true);
  });

  it('锁3：vite 已升 7.x（B3409 独立升级批）——不得回退到 6.x 及以下', () => {
    // 6.x 受 high 影响（≤6.4.3）；7.x 起修复。回退到 6 会让该闸门重新变红。
    expect(ver(pkg.devDependencies?.vite ?? pkg.dependencies.vite)[0]).toBeGreaterThanOrEqual(7);
  });
});
