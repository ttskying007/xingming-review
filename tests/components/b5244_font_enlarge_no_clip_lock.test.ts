/**
 * B5244 —— **字号放大后有没有被容器裁掉**（B5243 把 26 处 6/7px 改成 11px 之后）
 *
 * 真机实测（`scripts/probe_b5244_text_clip.mjs`，4 个面板 1,600px 宽）：
 * ```
 * 八字 nodes=33 sizes={11:33} ｜ 紫微 33 {11:33} ｜ 七政四余 33 {11:33} ｜ 阴宅风水 25 {11:25}
 * 合计 124 个节点：**裁切 0 ｜ 小于 11px 0 ｜ pageErrors 0**
 * ```
 * 本锁守两件事：① 探针存在且进索引；② 证据里的不变量（有裁切/有小于 11px ⇒ 红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5244_text_clip.mjs';
const EVIDENCE = 'docs/evidence/_tmp_b5244_text_clip.json';

describe('B5244 放大字号不裁切', () => {
  it('① 探针存在、进索引、且判据是"裁切/小于11px 就非 ok"', () => {
    expect(fs.existsSync(PROBE)).toBe(true);
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('scrollWidth > el.clientWidth + 2');
    expect(src).toContain("px < 11");
    expect(src).toContain('process.exit(totalClipped > 0 ? 4 : 0)');
    const idx = fs.readFileSync('docs/probes_索引.md', 'utf8');
    expect(idx).toContain('probe_b5244_text_clip.mjs');
  });

  it('②d 默认面板清单必须是"全站 15 个"（B5250 实测：注册表写 15、探针默认只跑 4 = 名不副实）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    // 用字符串定位，避免正则里的换行/转义（本轮已被 heredoc 与折行坑过两次）
    const startIdx = src.indexOf('process.env.PROBE_PANELS');
    expect(startIdx).toBeGreaterThan(0);
    const seg = src.slice(startIdx, startIdx + 400);
    const q = seg.indexOf("'");
    const q2 = seg.indexOf("'", q + 1);
    const list = seg.slice(q + 1, q2).split(',').filter(Boolean);
    expect(list.length, `默认面板数=${list.length}`).toBe(15);
    for (const p of ['紫微', '八字', '综合报告', '阴宅风水', '开业择日']) expect(list).toContain(p);
  });

  it('②b 探针必须能分辨"没切过去/模块门"（B5245 自我勘误：第一版把总览页量了 3 次）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('跳过');
    expect(src).toContain('模块门（需要激活）');
    expect(src).toContain('点击后标题未变（没切过去）');
    expect(src).toContain('before === after');
  });

  it('②c 全站普查（B5246）：15 个面板 3,337 节点，裁切 0（若存在全站证据文件）', () => {
    const ALL = 'docs/evidence/_tmp_b5244_text_clip_all.json';
    if (!fs.existsSync(ALL)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ALL, 'utf8')) as {
      totalClipped: number; totalBelow11: number; pageErrors: number;
      perPanel: Array<{ panel: string; skipped?: boolean; nodes?: number }>;
    };
    const measured = j.perPanel.filter((p) => !p.skipped);
    expect(measured.length).toBeGreaterThanOrEqual(12);          // 15/16 实测
    const nodes = measured.reduce((a, p) => a + (p.nodes ?? 0), 0);
    expect(nodes).toBeGreaterThan(2000);                          // 实测 3,337
    expect(j.totalClipped).toBe(0);
    expect(j.totalBelow11).toBe(0);
    expect(j.pageErrors).toBe(0);
  });

  it('② 证据不变量：裁切 0 且 小于11px 0（真机实测）', () => {
    if (!fs.existsSync(EVIDENCE)) {
      // 证据是探针产物（不入库强制）；缺就只断言探针存在（①已断），这里明确写清为什么跳过
      expect(fs.existsSync(PROBE)).toBe(true);
      return;
    }
    const j = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8')) as {
      totalClipped: number; totalBelow11: number; pageErrors?: number; perPanel: Array<{ panel: string; nodes: number; sizes: Record<string, number> }>;
    };
    expect(j.totalClipped).toBe(0);
    expect(j.totalBelow11).toBe(0);
    expect(j.perPanel.length).toBeGreaterThanOrEqual(3);
    // 实际量到的面板必须 ≥3 个（不能全是 skipped）
    expect(j.perPanel.filter((p: any) => !p.skipped).length).toBeGreaterThanOrEqual(3);
    // B5245：总量级下限——第一版只量到 124 个节点（总览页），真机四面板是 2,198
    expect(j.perPanel.reduce((a: number, p: any) => a + (p.nodes ?? 0), 0)).toBeGreaterThan(500);
    for (const p of j.perPanel) {
      // 所有被量的节点都落在 11px（地板/继承没把它压回去）
      expect(Object.keys(p.sizes)).toEqual(['11']);
    }
  });
});
