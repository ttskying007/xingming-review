/**
 * B5578/B5579 —— **三类报告导出正文的显示泄漏闸门**（SSR；屏幕看得见 ≠ 导出看得见）
 *
 * 由来：翻 `docs/evidence/_tmp_b5293_report.html` 时看到皇极天书条文表 **5 个 `[object Object]`**、
 * 前两列恒空。查下去发现 B5325 已经修好了——我拿的是**陈旧证据**。
 * 真正的缺口是：命理 23 章导出正文（`buildSectionBlocks`）**没有任何 SSR 判据**，
 * 只有浏览器探针看屏幕文本（`probe_b5276`）；而阳宅/阴宅各有覆盖闸。
 * 导出是"一次性动作"，用户不会重看，缺陷只会在纸面上出现。
 *
 * 本锁钉三件事：
 *  ① 判据本身不是恒真：喂 `[object Object]` / `NaN` / `Infinity` / `undefined` / `\uFFFD` 必须逐个抓到；
 *  ② 真实盘 23 章：泄漏 0、空壳 0、缺章 0（占位章允许短，但必须写"本次未产出"类诚实文案）；
 *  ③ 闸门有 npm 入口且进了 preflight（"有工具没人跑"= 没工具）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { findLeaks, inspectBlocks, isPlaceholder, LEAK_TOKENS } from '../../scripts/lib/export_text_leaks.mjs';

const SRC = 'scripts/audit_export_text_leaks.mjs';
/** B5576/B5578：证据落点进临时目录（脚本支持 `XMSY_EVIDENCE_DIR`）。 */
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5578-evidence-')) };
const CLI = 'node_modules/tsx/dist/cli.mjs';

type Group = {
  key: 'mingli' | 'yang' | 'yin'; label: string;
  sections: number; expectedSections: number; placeholders: number;
  leaks: number; tooShort: string[]; empty: string[]; missingSections: string[]; fixtureMissing: boolean;
  rows: { id: string; len: number; leakTotal: number; placeholder: boolean }[];
};
type Out = {
  sections: number; leaks: number; placeholders: number;
  tooShort: number; empty: number; missingSections: number; fixtureMissing: number; ok: boolean;
  groups: Group[];
};

describe('B5578 命理导出正文泄漏闸门', () => {
  it('① 判据反向自证：五种泄漏 token 逐个抓到，干净正文不误报', () => {
    for (const tok of LEAK_TOKENS) {
      const r = findLeaks(`<td>前缀${tok}后缀</td>`);
      expect(r.total, `${tok} 未被抓到`).toBe(1);
      expect(r.hits[tok]).toBe(1);
    }
    expect(findLeaks('<td>1984 年 · 86% · —</td>').total).toBe(0);
    // 占位判定：诚实文案算占位（允许短），纯空表不算
    expect(isPlaceholder('本次未产出（主龙路径不足）')).toBe(true);
    expect(isPlaceholder('<table></table>')).toBe(false);
    // 空壳：非占位且 < 40 字符
    const r = inspectBlocks([{ id: 'x', bodyHtml: '<p>短</p>' }, { id: 'y', bodyHtml: '本次未产出' }]);
    expect(r.tooShort).toEqual(['x']);
    expect(r.placeholders).toBe(1);
  });

  it('② 三类真实报告：46 章全部构建、0 泄漏、0 空壳、0 缺章、夹具齐', () => {
    // 脚本名必须**字面**出现在 exec 那一行（`audit_json_outlet_coverage` 的 covered 判据按行匹配）
    const out = execFileSync(process.execPath, [CLI, 'scripts/audit_export_text_leaks.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as Out;
    expect(j.leaks).toBe(0);
    expect(j.tooShort).toBe(0);
    expect(j.empty).toBe(0);
    expect(j.missingSections).toBe(0);
    expect(j.fixtureMissing).toBe(0);
    expect(j.sections).toBeGreaterThanOrEqual(170);
    expect(j.ok).toBe(true);
    // B5593：择日组（真跑引擎）必须 31/31 日、每派一章、无截断话术
    const zj = (j as unknown as { zeri?: { totalDays: number; datesInReport: number; methodSections: number; methods: number; truncationPhrases: number; ok: boolean } }).zeri;
    expect(zj, '闸门未输出择日统计').toBeTruthy();
    expect(zj!.totalDays).toBe(31);
    expect(zj!.datesInReport).toBe(31);
    expect(zj!.methodSections).toBe(zj!.methods);
    expect(zj!.truncationPhrases).toBe(0);
    expect(zj!.ok).toBe(true);
    // B5596：导出里"共 N 条，列前 M（M<N）"必须为 0（用户要求所有内容都导出）
    const tl = (j as unknown as { truncatedLists?: unknown[] }).truncatedLists;
    expect(tl, '闸门未输出截断清单').toEqual([]);
    const byKey = Object.fromEntries(j.groups.map((g) => [g.key, g]));
    expect(byKey.zeri, '择日组缺失').toBeTruthy();
    // 命理 23 章全建；阳宅/阴宅多一章"可视化图解"（静态图，不在注册表里）
    expect(byKey.mingli.sections).toBe(byKey.mingli.expectedSections);
    expect(byKey.mingli.sections).toBeGreaterThanOrEqual(23);
    expect(byKey.yang.sections).toBeGreaterThanOrEqual(byKey.yang.expectedSections);
    expect(byKey.yin.sections).toBeGreaterThanOrEqual(byKey.yin.expectedSections);
    for (const g of j.groups) {
      expect(g.missingSections, `${g.key} 缺章`).toEqual([]);
      expect(g.empty, `${g.key} 有空正文章`).toEqual([]);
    }
    // B5580：**退化输入**必须一起判 —— 健康盘证明不了"缺字段时印什么"
    // （实测：半截 baziChart 曾印「undefined 岁，undefined行」，report={} 时综合结论是空正文）
    for (const key of [
      'deg-null', 'deg-empty', 'deg-partial',
      // B5581：风水侧的退化输入（阳宅罗盘章曾在 data={} 时整章 0 字）
      'deg-yang-empty', 'deg-yang-nullish', 'deg-yin-empty', 'deg-yin-nullish',
    ]) {
      expect(byKey[key], `缺少退化组 ${key}`).toBeTruthy();
      expect(byKey[key].leaks, `${key} 泄漏`).toBe(0);
      expect(byKey[key].empty, `${key} 空正文`).toEqual([]);
      expect(byKey[key].tooShort, `${key} 空壳`).toEqual([]);
    }
    // 不是"全是占位"：命理多数章节必须有实质内容
    const solid = byKey.mingli.rows.filter((r) => !r.placeholder && r.len > 500);
    expect(solid.length).toBeGreaterThanOrEqual(15);
    expect(j.placeholders).toBeGreaterThanOrEqual(1);
  }, 180_000);

  it('②b 反证：注入一章带 `[object Object]` 的假正文 ⇒ --gate exit 1', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, [CLI, SRC, '--gate', '--inject-leak'], { encoding: 'utf8', env: ENV });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
    }
    expect(code).toBe(1);
    expect(out).toContain('ml__selftest__');
    expect(out).toContain('泄漏 1');
  }, 180_000);

  it('③ npm 入口 + preflight 第 45 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:export-text']).toBe(`${CLI} ${SRC}`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(SRC);
  });
});
