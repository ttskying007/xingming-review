/**
 * B1 歌诀补全测试：勾煞/绞煞/六厄（三合局定式，《三命通会》依据，customHit 实现）
 *
 * 双计分防回归：勾神/绞神/灾煞星/劫煞星/亡神星 与主神煞（勾煞/绞煞/灾煞/劫煞/亡神）
 * 同支同位 → 回退 na 防分数双计（本文件断言其不再命中）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha } from '../../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../../src/engine/bazi/shensha_lib';

function makeInput(yearZhi: string, dayZhi: string) {
  return {
    yearGan: '甲', yearZhi,
    monthGan: '丙', monthZhi: '寅',
    dayGan: '甲', dayZhi,
    hourGan: '甲', hourZhi: '子',
  };
}

describe('B1 歌诀补全：三合局定式凶神', () => {
  it('勾煞：寅午戌年见辰（墓冲）→ 日柱命中', () => {
    const r = calcShensha(makeInput('寅', '辰'));
    expect(r.some(x => x.name === '勾煞' && x.trigger?.includes('日柱'))).toBe(true);
    // 命盘无辰时 → 不命中
    const r2 = calcShensha(makeInput('寅', '午'));
    expect(r2.some(x => x.name === '勾煞')).toBe(false);
  });

  it('绞煞：寅午戌年见午 → 日柱命中；申子辰年见寅 → 命中', () => {
    const r = calcShensha(makeInput('寅', '午'));
    expect(r.some(x => x.name === '绞煞' && x.trigger?.includes('日柱'))).toBe(true);
    const r2 = calcShensha(makeInput('申', '寅'));
    expect(r2.some(x => x.name === '绞煞')).toBe(true);
  });

  it('六厄：申子辰年见卯（水死卯）/ 寅午戌年见酉（火死酉）', () => {
    const r = calcShensha(makeInput('子', '卯'));
    expect(r.some(x => x.name === '六厄' && x.trigger?.includes('日柱'))).toBe(true);
    const r2 = calcShensha(makeInput('午', '酉'));
    expect(r2.some(x => x.name === '六厄')).toBe(true);
  });

  it('六厄：巳酉丑年见子（金死子）/ 亥卯未年见午（木死午）', () => {
    const r = calcShensha(makeInput('巳', '子'));
    expect(r.some(x => x.name === '六厄' && x.trigger?.includes('日柱'))).toBe(true);
    const r2 = calcShensha(makeInput('亥', '午'));
    expect(r2.some(x => x.name === '六厄')).toBe(true);
  });

  it('同柱不同年支：勾煞/绞煞位置随三合局变化', () => {
    // 巳酉丑年勾未（墓丑冲未）；日支未 → 命中
    const r = calcShensha(makeInput('巳', '未'));
    expect(r.some(x => x.name === '勾煞')).toBe(true);
    // 亥卯未年勾丑；日支丑 → 命中
    const r2 = calcShensha(makeInput('亥', '丑'));
    expect(r2.some(x => x.name === '勾煞')).toBe(true);
  });

  it('双计分防回归：灾煞星/劫煞星/亡神星 同位别名 → na 不命中', () => {
    // B764 勘正：勾神/绞神非勾煞/绞煞别名——三命通会 L691 明文勾绞（爪牙煞）
    // 判据=命前三辰/后三辰+性别（对冲对），与三合局勾煞/绞煞异锚独立，
    // 移出别名组（b764 对拍守门），此处仅保留真别名三项。
    const aliasTargets = ['灾煞星', '劫煞星', '亡神星'];
    // 各取主神煞命中支，断言别名条目不再产出（防双计分）
    const cases: Array<[string, string]> = [
      ['灾煞星', '午'], // 申子辰灾午
      ['劫煞星', '巳'], // 申子辰劫巳
      ['灾煞星', '午'], // 申子辰灾午
      ['劫煞星', '巳'], // 申子辰劫巳
      ['亡神星', '亥'], // 申子辰亡亥
    ];
    for (const [name, dayZhi] of cases) {
      const r = calcShensha(makeInput(name === '灾煞星' || name === '劫煞星' || name === '亡神星' ? '申' : '寅', dayZhi));
      expect(r.some(x => x.name === name), `${name} 应为 na（不命中）`).toBe(false);
    }
    // 库定义断言：5 条别名条目 method 均为 na
    for (const t of aliasTargets) {
      const def = SHENSHA_LIB.find((d: any) => d.name === t);
      expect(def, `${t} 应存在于库中`).toBeDefined();
      expect(def!.method, `${t} method 应为 na`).toBe('na');
    }
  });

  it('主神煞正常可算：勾煞/绞煞/六厄 为 custom: 实现', () => {
    const targets = ['勾煞', '绞煞', '六厄'];
    for (const t of targets) {
      const def = SHENSHA_LIB.find((d: any) => d.name === t);
      expect(def, `${t} 应存在于库中`).toBeDefined();
      expect(String(def!.method).startsWith('custom:')).toBe(true);
    }
  });
});
