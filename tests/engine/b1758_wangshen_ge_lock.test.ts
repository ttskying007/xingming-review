/**
 * B1758 亡神选格+劫头财鬼+旌旗英雄煞锁测试（《三命通会》卷三 L637-655）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessWangshenGe } from '../../src/engine/bazi/bazi_wangshen_ge.ts';

describe('B1758 亡神选格', () => {
  it('富藏锚：庚年（金）克寅亡（木）——亥组亡在寅', () => {
    const r = assessWangshenGe('庚', '亥', '丙', [
      { gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '辰' },
      { gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(r.fucang).toBe(true);
    expect(r.detail).toContain('富藏');
  });

  it('珪玉锚：寅组亡在巳=庚长生+柱带官（丁火）', () => {
    const r = assessWangshenGe('庚', '寅', '庚', [
      { gan: '丁', zhi: '巳' }, { gan: '戊', zhi: '辰' },
      { gan: '庚', zhi: '戌' }, { gan: '辛', zhi: '卯' },
    ]);
    expect(r.changsheng).toBe(true);
    expect(r.detail).toContain('珪玉');
  });

  it('劫头见财锚（原例）：寅午戌人甲干见己亥', () => {
    const r = assessWangshenGe('甲', '午', '丙', [
      { gan: '庚', zhi: '午' }, { gan: '己', zhi: '亥' },
      { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '戌' },
    ]);
    // 甲木克己土=财 ✓
    expect(r.jietouCai).toBe(true);
    expect(r.jietouGui).toBe(false);
  });

  it('劫头见鬼锚（原例）：申子辰人甲干见辛巳', () => {
    const r = assessWangshenGe('甲', '子', '丙', [
      { gan: '庚', zhi: '子' }, { gan: '辛', zhi: '巳' },
      { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '戌' },
    ]);
    // 辛金克甲木=鬼 ✓
    expect(r.jietouGui).toBe(true);
    expect(r.jietouCai).toBe(false);
  });

  it('旌旗煞锚（原例）：甲寅日値己亥劫柱——甲己合+寅亥合', () => {
    const r = assessWangshenGe('甲', '午', '甲', [
      { gan: '庚', zhi: '午' }, { gan: '己', zhi: '亥' },
      { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(r.jingqiYingxiong).toBe('旌旗');
  });

  it('负例：巳年亡在申柱无申 → 全否', () => {
    const r = assessWangshenGe('庚', '巳', '丙', [
      { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '辰' },
      { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '卯' },
    ]);
    expect(r.fucang).toBe(false);
    expect(r.changsheng).toBe(false);
    expect(r.jingqiYingxiong).toBe('');
  });

  it('诚实登记锁+单源锁+接线锁', () => {
    const mod = readFileSync('src/engine/bazi/bazi_wangshen_ge.ts', 'utf-8');
    for (const kw of ['临官', '銮舆', '义门', '锦里', '分劫聚劫', 'B291', 'L657 评分域', 'SANHE_TABLE.wangshen', 'GAN_MAP.tianyi', 'GAN_HE', 'LIU_HE']) {
      expect(mod).toContain(kw);
    }
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_wangshen_ge.ts'");
    expect(src).toContain('assessWangshenGe(');
    expect(src).toContain('B1758');
  });
});
