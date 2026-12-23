/**
 * B1757 渲染出口补齐锁：dayMasterElement/shengKeRelations/primaryYongshen/punishments+harms
 * 引擎产出但前端 0 消费的 4 字段补入 ComprehensiveReportPanel（B 方向⑥数据完整性-前端显示遗漏）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const panel = 'src/components/panels/ComprehensiveReportPanel.tsx';

describe('B1757 渲染出口补齐', () => {
  it('四字段均在面板消费', () => {
    const src = readFileSync(panel, 'utf-8');
    expect(src).toContain('wuxing.dayMasterElement');
    expect(src).toContain('wuxing.shengKeRelations');
    expect(src).toContain('tiaohou.primaryYongshen');
    expect(src).toContain('xingchong.punishments');
    expect(src).toContain('xingchong.harms');
  });

  it('B1757 标记在案（防回退锚）', () => {
    const src = readFileSync(panel, 'utf-8');
    expect((src.match(/B1757/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it('引擎接口四字段定义在案', () => {
    const eng = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    for (const f of ['dayMasterElement', 'shengKeRelations', 'primaryYongshen', 'punishments']) {
      expect(eng).toContain(`${f}:`);
    }
  });
});
