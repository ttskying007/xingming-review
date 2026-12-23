import { describe, expect, it } from 'vitest';
import fs from 'node:fs';


/**
 * B5010 —— **「寻龙精度降级」三面齐**（面板 / PDF / 报告模式）
 *
 * 面板与 PDF 早就有（B3282/B4035），**报告模式此前没有**。
 * 现在必须补的理由：B5005/B5006 之后这段提示**带着可执行动作**
 * （"缩到跨度 ≤7km（即半径 ≤3km）再算一次穴场"）——
 * 只在面板有 ⇒ 用户导出的报告里就看不到该怎么补救。
 */

const REPORT = 'src/utils/report_section_content.ts';
const PDF = 'src/utils/fengshui_pdf_export.ts';
const PANEL = 'src/components/panels/yin/YinResultsPanel.tsx';

describe('B5010 寻龙精度降级三面齐', () => {
  it('① 报告模式新增 veinDegradationHtml 并挂进 yin.xueScore', () => {
    const s = fs.readFileSync(REPORT, 'utf8');
    expect(s).toContain('function veinDegradationHtml');
    expect(s).toContain('+ veinDegradationHtml(ctx.data)');
  });

  it('② 三面都写"数据可信度"这个共同前缀（清单按它匹配）', () => {
    expect(fs.readFileSync(REPORT, 'utf8')).toContain('数据可信度');
    expect(fs.readFileSync(PDF, 'utf8')).toContain('数据可信度');
    expect(fs.readFileSync(PANEL, 'utf8')).toContain('寻龙精度降级');
  });

  it('③ 清单已登记 yin.veinDegradation（新内容必须进三面清单）', () => {
    // 不能 `import` 那个 .mjs —— 它带 shebang（AGENTS 已记：带 shebang 的 .mjs 不能被 vitest import），
    // 直接 import 会抛 "Invalid or unexpected token"。改读源码断言。
    const list = fs.readFileSync('scripts/lib/surface_coverage.mjs', 'utf8');
    expect(list).toContain("id: 'yin.veinDegradation'");
  });

  it('④ 三面口径一致：causes/actions 全量（B5597：不再 ≤5）、去 markdown 粗体', () => {
    const r = fs.readFileSync(REPORT, 'utf8');
    const i = r.indexOf('function veinDegradationHtml');
    const block = r.slice(i, i + 1600);
    expect(block).toContain('EXPORT_FULL_CAP');
    // B5030：实测 fallback 档有 4 条建议，旧的 ≤3 会静默丢一条 ⇒ 两处都提到 5
    expect(block).toContain('actionsAll.slice(0, EXPORT_FULL_CAP)');
    expect(block).toContain('/[*]{2}/g');
    const p = fs.readFileSync(PDF, 'utf8');
    expect(p).toContain('/[*]{2}/g');
    expect(p).toContain('for (const a of (vd.actions ?? []).slice(0, EXPORT_FULL_CAP))');
  });

  it('⑤ 反证：level === "ok" 时不许产出标题（正常地块不许被误报）', () => {
    const r = fs.readFileSync(REPORT, 'utf8');
    const i = r.indexOf('function veinDegradationHtml');
    const block = r.slice(i, i + 800);
    expect(block).toContain("if (lv === 'ok') return '';");
  });
});
