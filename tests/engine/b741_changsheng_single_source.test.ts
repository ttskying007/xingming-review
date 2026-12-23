import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { CHANGSHENG_START } from '../../src/engine/constants.ts';

/**
 * B741：长生起点表单源收口守门（B720 逐位一致证后收口，B640/B716 延伸）
 *
 * 收口面（bazi 系 2 局部表 → constants.ts 单源）：
 * - bazi_engine CHANGSHENG_START（{startZhi,direction} 原结构即单源形态）
 * - shensha_calc CHANGSHENG_START（Record<string,string> → 消费点 .startZhi 适配）
 *
 * 跨系不收口（B628 分野合法）：shensha_calc 之外 hehun/liunian_data/luming 属他系
 * 同名表（B720 已对拍一致，分野锚定各自语义）。
 */

const GOLD: Record<string, { startZhi: string; direction: number }> = {
  甲: { startZhi: '亥', direction: 1 },
  丙: { startZhi: '寅', direction: 1 },
  戊: { startZhi: '寅', direction: 1 },
  庚: { startZhi: '巳', direction: 1 },
  壬: { startZhi: '申', direction: 1 },
  乙: { startZhi: '午', direction: -1 },
  丁: { startZhi: '酉', direction: -1 },
  己: { startZhi: '酉', direction: -1 },
  辛: { startZhi: '子', direction: -1 },
  癸: { startZhi: '卯', direction: -1 },
};

describe('B741 长生起点单源收口守门', () => {
  it('constants.ts 单源表 = 标准金表（阳顺阴逆）', () => {
    expect(CHANGSHENG_START).toEqual(GOLD);
  });

  it('bazi_engine/shensha_calc 局部定义已移除、改从 constants 导入', () => {
    for (const f of [
      'src/engine/bazi/bazi_engine.ts',
      'src/engine/bazi/shensha_calc.ts',
    ]) {
      const src = fs.readFileSync(f, 'utf-8');
      expect(src, f).not.toMatch(/const CHANGSHENG_START\b[^=]*=\s*\{/);
      expect(src, f).toMatch(/from ['"]\.\.\/constants\.ts['"]/);
      expect(src, f).toContain('CHANGSHENG_START');
    }
  });

  it('shensha_calc 消费点已适配 .startZhi（无裸 Record 取值）', () => {
    const src = fs.readFileSync('src/engine/bazi/shensha_calc.ts', 'utf-8');
    expect(src).not.toMatch(/CHANGSHENG_START\[ctx\.dayGan\]\)/); // 裸取值已消除
    expect(src).toContain('CHANGSHENG_START[ctx.dayGan].startZhi');
  });
});
