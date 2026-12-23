/**
 * B5096 —— **1,337 处 `text-[8px]`/`text-[9px]`：既不生效，又刷出 1,337 条警告**
 *
 * `src/index.css` 有全局字号地板：
 * ```css
 * .text-\[8px\], .text-\[9px\] { font-size: 11px !important; }
 * ```
 * 实测（真浏览器里动态建元素）：`text-[8px] → 11px`、`text-[9px] → 11px`、`text-[10px] → 12px`。
 * 也就是说源码里那 1,337 处**没有任何视觉效果**，却：
 * ① 刷出 1,337 条 lint 警告（占全部警告的 **38%**）；
 * ② 让读者误以为那里是 8/9px（"会骗人的代码"）。
 *
 * 更关键的是那条 lint 规则的注释写着「此规则**仅阻断新代码引入**」，而它只是 warning、
 * 总数基线 4000 ⇒ 存量 1,337 时**再新增多少都不会红**（"规矩写在注释里等于没有规矩"，B4432 同族）。
 *
 * 处置：1,337 处统一写成 `text-[11px]`（渲染等价），并把该规则变成**棘轮**（基线 0）。
 * 等价性证据：`scripts/probe_b5096_font_histogram.mjs` 采集面板上所有带文字元素的
 * `getComputedStyle().fontSize` **直方图**，改前/改后逐键相等。
 */
import { describe, it, expect, vi } from 'vitest';

/**
 * B5096b —— 本文件**每次都要真跑一遍 eslint（~95s）**，默认 60s 超时必然假红。
 * 按仓内约定用**文件级** `vi.setConfig`（`describe(name, fn, timeout)` 在本版本不生效，B3487）。
 */
vi.setConfig({ testTimeout: 600_000 });
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const walk = (dir: string, out: string[] = []) => {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|css)$/.test(n)) out.push(p);
  }
  return out;
};

describe('B5096 过小字号归一化 + 棘轮', () => {
  it('锁1：`src/**` 里不再有 text-[8px] / text-[9px]', () => {
    const bad: string[] = [];
    for (const f of walk('src')) {
      if (f.endsWith('index.css')) continue; // 地板块本身要保留（见锁4）
      const src = fs.readFileSync(f, 'utf8');
      if (/text-\[(8|9)px\]/.test(src)) bad.push(f.split(path.sep).join('/'));
    }
    expect(bad, `仍有：${bad.slice(0, 5).join(', ')}`).toEqual([]);
  });

  it('锁2：lint 里「字号过小」计数为 0，且棘轮基线默认为 0', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_lint_errors.mjs', '--json'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 900_000,
      env: { ...process.env, LINT_EVIDENCE: 'tests/fixtures/_audit_b5096/lint.json' },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.smallFont).toBe(0);
    expect(j.smallFontBaseline).toBe(0);
    // 总警告数也随之从 3,556 掉到 2,219 附近（±50 容忍后续批次增删）
    expect(j.warnings).toBeLessThan(2300);
  });

  it('锁3（反证·棘轮方向）：把基线压到 -1 ⇒ 闸门必须红（证明它真的在拦）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_lint_errors.mjs', '--gate'], {
        stdio: 'ignore',
        timeout: 900_000,
        env: {
          ...process.env,
          LINT_SMALLFONT_BASELINE: '-1',
          LINT_EVIDENCE: 'tests/fixtures/_audit_b5096/lint_gate.json',
        },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    expect(code).toBe(1);
  });

  it('锁4（防御纵深）：字号码板块仍在（历史上千处任意值小字号靠它兜底）', () => {
    const css = fs.readFileSync('src/index.css', 'utf8');
    expect(css).toContain('.text-\\[8px\\], .text-\\[9px\\]');
    expect(css).toContain('font-size: 11px !important');
  });

  it('锁5（等价性证据）：改前/改后三面板字号直方图逐键相等，小字号类名计数归零', () => {
    const be = 'docs/evidence/_tmp_b5096_font_before.json';
    const af = 'docs/evidence/_tmp_b5096_font_after.json';
    if (!fs.existsSync(be) || !fs.existsSync(af)) return; // 没跑过探针的机器跳过（不假红）
    const a = JSON.parse(fs.readFileSync(be, 'utf8'));
    const b = JSON.parse(fs.readFileSync(af, 'utf8'));
    const panels = Object.keys(a.panels ?? {});
    expect(panels.length).toBeGreaterThanOrEqual(3);
    for (const k of panels) {
      const ha = a.panels[k].hist ?? {};
      const hb = b.panels[k].hist ?? {};
      const keys = [...new Set([...Object.keys(ha), ...Object.keys(hb)])].sort();
      for (const key of keys) {
        expect(hb[key] ?? 0, `${k} 的 ${key} 计数变了（改了字号就会变）`).toBe(ha[key] ?? 0);
      }
      // 改后不许再有小字号类名
      expect(b.panels[k].tinyClasses).toBe(0);
    }
    expect(b.pageErrors).toEqual([]);
  });
});
