import { describe, it, expect } from 'vitest';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';

/**
 * B764：勾神/绞神补建对拍守门（缺星消账，B630 攀鞍先例）
 *
 * 权威锚：《三命通会》L691（论勾绞【一名爪牙煞】）：
 * 「阳男阴女命前三辰为勾，命后三辰为绞；
 *   阴男阳女命前三辰为绞，命后三辰为勾」
 * 双例证：
 * - 甲子阳命人，卯为勾，酉为绞
 * - 乙丑阴命人，辰为绞，戌为勾
 */

const base = {
  yearGan: '甲', yearZhi: '子',
  monthGan: '丙', monthZhi: '寅',
  dayGan: '癸', dayZhi: '卯',
  hourGan: '辛', hourZhi: '酉',
};

function shenshaNames(input: Parameters<typeof calcShensha>[0]): string[] {
  return calcShensha(input)
    .filter(r => r.name === '勾神' || r.name === '绞神')
    .map(r => r.name);
}

describe('B764 勾绞补建对拍（三命通会 L691）', () => {
  it('例证1：甲子阳男 → 卯为勾、酉为绞', () => {
    const hits = shenshaNames({ ...base, yearGan: '甲', yearZhi: '子', gender: 'male' });
    expect(hits).toContain('勾神'); // 勾=命前三辰=卯
    expect(hits).toContain('绞神'); // 绞=命后三辰=酉
  });

  it('例证2：乙丑阴男 → 戌为勾、辰为绞（含戌辰柱命例）', () => {
    const hits = shenshaNames({
      yearGan: '乙', yearZhi: '丑',
      monthGan: '戊', monthZhi: '辰',
      dayGan: '壬', dayZhi: '戌',
      hourGan: '甲', hourZhi: '辰',
      gender: 'male',
    });
    expect(hits).toContain('勾神'); // 勾=命后三辰=戌（日柱）
    expect(hits).toContain('绞神'); // 绞=命前三辰=辰（月/时柱）
  });

  it('阴阳女对偶：甲子阴女=阳男阴女组（勾卯绞酉）；乙丑阳女=阴男阳女组（勾戌绞辰）', () => {
    const hits1 = shenshaNames({ ...base, yearGan: '甲', yearZhi: '子', gender: 'female' });
    expect(hits1).toContain('勾神');
    expect(hits1).toContain('绞神');
    const hits2 = shenshaNames({
      yearGan: '乙', yearZhi: '丑',
      monthGan: '戊', monthZhi: '辰',
      dayGan: '壬', dayZhi: '戌',
      hourGan: '甲', hourZhi: '辰',
      gender: 'female',
    });
    expect(hits2).toContain('勾神');
    expect(hits2).toContain('绞神');
  });

  it('诚实降级：未提供 gender 时不出现勾绞', () => {
    const hits = shenshaNames({ ...base, yearGan: '甲', yearZhi: '子' });
    expect(hits).toEqual([]);
  });

  it('宫位校验：勾/绞按支落柱（甲子阳男勾=卯只在日柱，绞=酉只在时柱）', () => {
    const res = calcShensha({ ...base, yearGan: '甲', yearZhi: '子', gender: 'male' });
    const gouTriggers = res.filter(r => r.name === '勾神').flatMap(r => r.trigger);
    const jiaoTriggers = res.filter(r => r.name === '绞神').flatMap(r => r.trigger);
    expect(gouTriggers).toContain('日柱'); // 日柱癸卯
    expect(gouTriggers).not.toContain('月柱'); // 月柱寅非卯
    expect(jiaoTriggers).toContain('时柱'); // 时柱辛酉
  });

  it('shensha_lib x055/x056 method 已改 custom（不再 na）', () => {
    const gou = SHENSHA_LIB.find(d => d.id === 'x055');
    const jiao = SHENSHA_LIB.find(d => d.id === 'x056');
    expect(gou?.method).toBe('custom:goushen');
    expect(jiao?.method).toBe('custom:jiaoshen');
  });
});
