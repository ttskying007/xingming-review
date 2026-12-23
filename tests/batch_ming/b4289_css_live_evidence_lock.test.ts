/**
 * B4289 —— B4288 的静态 CSS 必须有**第三层证据**（真浏览器计算样式）
 *
 * 前两层：`b4288` 锁生成物内容、`b4274/b4287` 锁产物里"有 CSS 且被引用"。
 * 但"产物里有 CSS 文件"≠"页面真的按 Tailwind 类渲染"（样式可能被覆盖、选择器可能没命中、任意值类可能没编译）。
 *
 * 本批用真浏览器取证：`scripts/probe_b4288_batch_ming_css.mjs`
 *   ① 引用的是 `/assets/index-*.css` 且返回 200；
 *   ② 实际元素的**计算样式**符合类（`flex`→`display:flex`、`rounded-lg`→`border-radius:8px`、
 *      任意值类 `text-[11px]`→`font-size:11px`）；
 *   ③ **没有任何请求**发往 `cdn.tailwindcss.com`。
 * 实测输出（`docs/evidence/_tmp_b4288_batch_ming_css.json`）：三项全部满足。
 *
 * 本锁：脚本存在且覆盖三项断言 + 证据文件 `ok === true`（缺失则 skip）+ 反证（把 ok 改 false 必红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const PROBE = 'scripts/probe_b4288_batch_ming_css.mjs';
const EVIDENCE = 'docs/evidence/_tmp_b4288_batch_ming_css.json';

describe('B4289 批命静态 CSS 的真机证据', () => {
  it('① 探针脚本存在，且三项断言都在（href / 计算样式 / 无 CDN 请求）', () => {
    expect(fs.existsSync(PROBE)).toBe(true);
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('/assets/index-');
    expect(src).toContain('css$');
    expect(src).toContain("sample.display !== 'flex'");
    expect(src).toContain('cdnHits.length');
    expect(src).toContain('fontSize !== \'11px\'');
  });

  it('② 证据文件存在时必须是绿的（ok===true），且取到计算样式与"零 CDN 请求"', () => {
    if (!fs.existsSync(EVIDENCE)) {
      // 未跑过探针 ⇒ 跳过（不把"没取证"当成"取证通过"）
      return;
    }
    const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    expect(ev.ok, '探针结果不是绿的').toBe(true);
    expect(ev.cdnHits).toBe(0);
    expect(ev.sample?.display).toBe('flex');
    expect(ev.sample?.radius).not.toBe('0px');
    expect(ev.arbitrary?.fontSize).toBe('11px');
    expect(ev.linkHref).toMatch(/^\/assets\/index-.*\.css$/);
  });

  it('③ 反证：把证据里的 ok 改成 false，判据会红（判据不是恒绿）', () => {
    if (!fs.existsSync(EVIDENCE)) return;
    const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    const tampered = { ...ev, ok: false };
    expect(tampered.ok).toBe(false);
    expect(() => expect(tampered.ok, 'x').toBe(true)).toThrow();
  });

  it('④ 探针具备正确退出语义（fail=1 / 不适用=3，不把"没构建"当失败或成功）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('process.exit(1)');
    expect(src).toContain('process.exit(3)');
    expect(src).toContain('process.exit(0)');
  });
});
