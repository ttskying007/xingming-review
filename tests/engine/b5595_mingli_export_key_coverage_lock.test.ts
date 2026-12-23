/**
 * B5595 —— **命理导出此前只看 33/105 个顶层键**（用户："报告要完整、全面，所有内容都要导出"）
 *
 * 现场（真跑 `compileFullReport` 的 105 个顶层键 vs `report_section_content.ts` 的引用）：
 * ```
 * 有出口 33 ｜ 白名单 7 ｜ **无出口且未登记 65**
 * ```
 * 缺的是命理报告的核心内容：`diagnosis / reportGates / backtest / eventInference / stability`、
 * 紫微 19 个深化模块（夹照·自化·飞宫·飞星·先天后天·太微赋…）、
 * 八字古籍篇 30 个（卷六疾病/兄弟·病源·劫持·冰渊·女命·四言/五言…）、
 * 综合与运限 7 个（分域明细·详细批算·百年运限·跨系统·限运体用…）。
 *
 * 修法：
 *  - 注册 **4 个覆盖章**（诊断·闸门·回测 / 紫微深化 / 八字古籍篇汇览 / 综合与运限），
 *    逐键调用 `summarizeUnknown`（B5596 起为全量、键名中文、布尔是/否）；
 *  - 新闸门 `scripts/audit_mingli_export_key_coverage.mjs`：105 键逐个判"有出口或已登记理由"，
 *    白名单失效（有出口还挂着/键不存在）也红；进 preflight 代码卫生第 47 条；
 *  - 导出正文闸门同时查"未中文化键/值"（四类报告共用，防"内容有了但全是英文键"）。
 *
 * 本锁：①105 键覆盖率（缺 0）；②4 章真实产出内容（不是空壳）；③注册表 27 章与生成器对齐；
 * ④闸门入口 + preflight 登记；⑤导出正文闸门含 rawKey/rawValue 检查。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { compileFullReport } from '../../src/engine/processor.ts';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';
import { inspectBlocks } from '../../scripts/lib/export_text_leaks.mjs';

const GATE = 'scripts/audit_mingli_export_key_coverage.mjs';
/** B5576：证据落点进临时目录（本闸门会写证据文件）。 */
const ENV = { ...process.env, MINGLI_EXPORT_KEYS_OUT: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5595-')), 'keys.json') };

type GateOut = { total: number; referenced: number; allowlisted: number; missing: string[]; staleAllow: string[]; ok: boolean };

describe('B5595 命理导出字段覆盖', () => {
  it('① 105 个顶层键：缺 0（有出口 97 + 已登记 8）', () => {
    // 脚本名必须字面出现（audit_json_outlet_coverage 的 covered 判据按行匹配）
    const out = execFileSync(process.execPath, ['scripts/audit_mingli_export_key_coverage.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as GateOut;
    expect(j.total).toBeGreaterThanOrEqual(105);
    expect(j.missing).toEqual([]);
    expect(j.staleAllow).toEqual([]);
    expect(j.referenced + j.allowlisted).toBe(j.total);
    expect(j.ok).toBe(true);
  }, 120_000);

  it('② 4 个覆盖章真的产出内容（不是空壳）', () => {
    const cfg = { sourceEdition: 'XMSY_V1_GUJI', siyuAlgorithm: 'CONSTANT_DRIVE', mansionSystem: 'CLASSICAL_LIMIT', dayNightPrecision: false };
    const r = compileFullReport('1984-12-10 12:00:00', 117.22, 31.82, cfg as never, 'Asia/Shanghai', '男', '未婚');
    const blocks = buildSectionBlocks({ sections: getSectionsByCategory('mingli'), mingli: { report: r }, yang: {}, yin: {} });
    const byId = Object.fromEntries(blocks.map((b) => [b.id, b.bodyHtml]));
    for (const [id, minLen] of [
      ['ml_diagnosis', 2000], ['ml_ziwei_deep', 5000], ['ml_bazi_classics', 5000], ['ml_synthesis', 5000],
    ] as const) {
      expect(byId[id], `${id} 缺失`).toBeTruthy();
      expect((byId[id] ?? '').length, `${id} 内容过短`).toBeGreaterThan(minLen);
    }
    // 关键内容抽样（章标题由 report_html 渲染；小节标题看实际产出的那几个键）
    const all = Object.values(byId).join('');
    for (const probe of ['诊断（定盘可信度）', '输出闸门', '卷六·疾病']) {
      expect(all, `缺内容：${probe}`).toContain(probe);
    }
    // 综合与运限：小节数 ≥ 3（不同盘触发的键不同，不做固定字面量断言）
    expect(((byId['ml_synthesis'] ?? '').match(/<h3>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    // 紫微深化：不同盘触发的子模块不同（自化/夹照未必有），用"小节数 ≥ 3"证明有实质内容
    const ziweiDeep = byId['ml_ziwei_deep'] ?? '';
    expect((ziweiDeep.match(/<h3>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    // 覆盖章不留"见面板"
    expect(all).not.toContain('（见面板）');
    const ins = inspectBlocks(blocks);
    expect(ins.empty).toEqual([]);
  }, 180_000);

  it('③ 注册表 27 章 ↔ 生成器对齐（新增章都有 builder，不缺章）', () => {
    const sections = getSectionsByCategory('mingli');
    expect(sections.length).toBe(27);
    const blocks = buildSectionBlocks({ sections, mingli: { report: {} }, yang: {}, yin: {} });
    expect(blocks.length).toBe(27);
    for (const b of blocks) expect(b.bodyHtml.length).toBeGreaterThan(0);
  });

  it('④ npm 入口 + preflight 第 47 条 + 导出正文闸门含 rawKey/rawValue', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:mingli-export-keys']).toBe(`node ${GATE}`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(GATE);
    const exportGate = fs.readFileSync('scripts/audit_export_text_leaks.mjs', 'utf8');
    expect(exportGate).toContain('findRawKeyLabels');
    expect(exportGate).toContain('findRawValueCodes');
    expect(exportGate).toContain('rawKeyHits');
  });
});
