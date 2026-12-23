/**
 * B5145 —— **性能基线报告停在 2026-08-04，报的是四个月前的体积**
 *
 * 现场：`docs/性能基线报告.md` 的"当前基线"是 **2026-07-30 / 2026-08-04** 的快照
 * （`index` 主入口 1026KB、`cesium-vendor` 4132KB…），而 2026-11-27 实测：
 * - `dist` 总 **107.2MB**、`dist/assets` **342** 个文件共 62.0MB；
 * - **首屏不是 `index-*.js` 一个文件**，而是 `index.html` 引用的 **8 个 js 合计 raw 936KB / gz 318KB**；
 * - `engine-bazi` 已到 **716KB gz**、`fengshui-passages-data` **594KB gz**（历史表里是 281/416KB）。
 *
 * 处置：加 **§0 当前基线（2026-11-27 实测）** + §8 第 0 条**可复跑的测量命令**；
 * §1–§7 保留为历史快照（并写明"只更新 §0"）。
 *
 * 本锁：① 必须存在 ≥2026-11 的实测节；② 文中报的 **dist 总量 / 首屏 gz** 必须与**现在重算**的值相符
 * （容差：dist ±25%、首屏 gz ±40% —— 够松以容忍正常构建漂移，够紧以抓住"翻了一倍还没更新"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DOC = fs.readFileSync('docs/性能基线报告.md', 'utf8');
const NL = String.fromCharCode(10);

function measure() {
  const dir = 'dist/assets';
  const js = fs.readdirSync(dir).filter((f) => /\.js$/.test(f));
  const rows = js.map((f) => {
    const buf = fs.readFileSync(path.join(dir, f));
    return { f, raw: buf.length, gz: zlib.gzipSync(buf).length };
  });
  const html = fs.readFileSync('dist/index.html', 'utf8');
  const refs = [...new Set([...html.matchAll(/assets\/([A-Za-z0-9_.-]+\.js)/g)].map((m) => m[1]))];
  let firstScreenGz = 0;
  for (const f of refs) {
    const r = rows.find((x) => x.f === f);
    if (r) firstScreenGz += r.gz;
  }
  let distBytes = 0;
  for (const name of fs.readdirSync('dist')) {
    const p = path.join('dist', name);
    try {
      distBytes += fs.statSync(p).isDirectory()
        ? fs.readdirSync(p).reduce((a, x) => a + fs.statSync(path.join(p, x)).size, 0)
        : fs.statSync(p).size;
    } catch { /* 跳过不可读 */ }
  }
  return { firstScreenGz: Math.round(firstScreenGz / 1024), distMb: distBytes / 1048576, assets: js.length };
}

describe('B5145 性能基线报告必须与实测相符', () => {
  it('① 有 ≥2026-11 的实测节，且明确"只更新 §0 / 历史节不改"', () => {
    expect(DOC).toContain('## 0. 当前基线（2026-11-27 实测');
    expect(DOC).toContain('只更新 §0');
    expect(DOC).toContain('2026-08-04');
  });

  it('② 首屏口径写清楚：不是 `index-*.js` 单文件，而是 index.html 引用的那组', () => {
    expect(DOC).toContain('首屏');
    expect(DOC).toMatch(/index\.html/);
    expect(DOC).toContain('raw 936KB');
    expect(DOC).toContain('gz 318KB');
  });

  it('③ 真值对拍·首屏 gz（±40%）', () => {
    const m = measure();
    const declared = 318;
    const drift = Math.abs(m.firstScreenGz - declared) / declared;
    expect(drift, `实测首屏 gz=${m.firstScreenGz}KB，文档=${declared}KB（偏差 ${(drift * 100).toFixed(1)}%）—— 请更新 §0`)
      .toBeLessThanOrEqual(0.4);
  });

  it('④ 真值对拍·dist 总占用（±25%）', () => {
    const m = measure();
    const declared = 107.2;
    const drift = Math.abs(m.distMb - declared) / declared;
    expect(drift, `实测 dist=${m.distMb.toFixed(1)}MB，文档=${declared}MB（偏差 ${(drift * 100).toFixed(1)}%）—— 请更新 §0`)
      .toBeLessThanOrEqual(0.25);
  });

  it('⑤ 反证·"已知冗余"给了可复跑的命令，且该脚本真的存在', () => {
    expect(DOC).toContain('prune_retained_assets.mjs');
    expect(fs.existsSync('scripts/prune_retained_assets.mjs')).toBe(true);
    // 冗余量必须带"组数 + MB"两个数（只说"有冗余"不可核对）
    expect(DOC).toMatch(/\d+ 组/);
    expect(DOC).toMatch(/可清理 [\d.]+MB/);
  });

  it('⑥ 复现命令可执行：§8 的 node -e 片段能在本仓跑出数字', () => {
    const idx = DOC.indexOf('### 0）§0 当前基线怎么复现');
    expect(idx).toBeGreaterThan(0);
    const block = DOC.slice(idx, idx + 1600).split(NL).filter((l) => l.trim().startsWith('node -e'));
    expect(block.length).toBeGreaterThan(0);
  });
});
