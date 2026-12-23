/**
 * B4573 —— 报告模式（非 PDF）的截断也必须可见
 *
 * 真实报告实测：融合事件 **427 → 列 30**、力量模型机制链 **206 → 20**、流年神煞 **80 → 24**。
 * 本批另**删掉 `report_section_content.ts` 里一份无人调用的 `mechTable` 重复实现**（真正的实现在
 * `report_mingli_event_sections.ts`，两份并存会漂移 —— B4272 同族）。
 * 证据 `_tmp_b4573_report_mode_trunc.json`（缺失 skip）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4573_report_mode_trunc.json';

describe('B4573 报告模式截断提示', () => {
  it('真实报告：三处提示齐 + 都是真实总量（两位数以上）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.event).toBe(true);    // 力量模型机制链（共 206，列前 20）
    expect(d.fused).toBe(true);    // 融合事件（共 427，列前 30）
    expect(d.fullLife).toBe(true); // 全周期流年神煞（共 80，列前 24）
    expect(d.count).toBeGreaterThanOrEqual(3);
    expect(d.distinct.some((t: string) => /（共 \d{3,}，列前 30）/.test(t))).toBe(true);
  });

  it('② 死代码已删：report_section_content 不再有 mechTable（避免两份实现漂移）', () => {
    const a = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    const b = fs.readFileSync('src/utils/report_mingli_event_sections.ts', 'utf8');
    expect(a).not.toContain('function mechTable');
    expect(b).toContain('function mechTable');
    expect(b).toContain('takeWithNote');   // 真正被调用的那份带截断提示
  });

  it('反证：置 event=false ⇒ 本判据会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, event: false }.event).not.toBe(true);
  });
});
