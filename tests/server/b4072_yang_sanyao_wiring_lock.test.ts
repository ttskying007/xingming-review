/**
 * B4072 — 八宅「门主灶」三要：从"三个字段永远不产出"到"可选采集 + 透传"
 *
 * 现场：`BazhaiGrid` 用 `doorDirection/masterDirection/stoveDirection` 在八宅盘上画「门/主/灶」，
 * 而引擎**从不产出**这三个字段 ⇒ 盘上永远只标门位（且连门位也没数据）。
 * `audit_yang_details_read_gaps`（B4072 新工具）实测：真缺 3 → 0。
 *
 * 边界：只做**位置标注的透传**，不据此算吉凶（"主卧/灶位在哪个方位算吉"需要判法与依据，本批不臆造）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TYPES = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
const BAZHAI = fs.readFileSync('src/engine/fengshui/yang/bazhai.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf8');
const INPUT = fs.readFileSync('src/components/panels/yang/YangInputPanel.tsx', 'utf8');
const RESULTS = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');

describe('B4072 八宅门主灶三要', () => {
  it('锁1：输入类型有三个可选字段', () => {
    for (const k of ['doorDirection?: string', 'masterDirection?: string', 'stoveDirection?: string']) {
      expect(TYPES).toContain(k);
    }
  });

  it('锁2：八宅插件透传（填了才透出）', () => {
    expect(BAZHAI).toContain('...(yangInput.doorDirection ? { doorDirection: yangInput.doorDirection } : {})');
    expect(BAZHAI).toContain('...(yangInput.masterDirection ? { masterDirection: yangInput.masterDirection } : {})');
    expect(BAZHAI).toContain('...(yangInput.stoveDirection ? { stoveDirection: yangInput.stoveDirection } : {})');
  });

  it('锁3：输入面板有「未采集」选项（空值必须可选，不能强制）', () => {
    expect(INPUT).toContain('门主灶三要（可选）');
    expect(INPUT).toContain('<option value="">未采集</option>');
  });

  it('锁4（诚实）：未采集时盘面要明说，不许让用户以为"没有主/灶"', () => {
    expect(RESULTS).toContain('bazhai-sanyao-uncollected');
    expect(RESULTS).toContain('未采集「门主灶」方位');
  });

  it('锁5：面板 state 三向在位并传入', () => {
    expect(PANEL).toContain("const [doorDirection, setDoorDirection] = useState('');");
    expect(PANEL).toContain('masterDirection={masterDirection}');
    expect(PANEL).toContain('stoveDirection={stoveDirection}');
  });
});
