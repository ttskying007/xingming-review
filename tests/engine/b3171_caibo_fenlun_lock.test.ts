import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessCaiboFenlun,
  CAIBO_TABLE,
  CAIBO_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3171 财帛宫分论锁', () => {
  it('锁1 表结构 84 行+源码锚+runner 接线+斗君登记+耗天空近似+文曲铃星照录', () => {
    expect(CAIBO_TABLE_SIZE).toBe(84);
    expect(CAIBO_TABLE.length).toBe(84);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3171 财帛宫分论表（@59339-60383 24 句忠实拆行）');
    expect(src).toContain('句 23-24 斗君流月域登记不装=B3156 口径');
    expect(src).toContain('文曲/铃星「入庙」aux/sha 亮度面不硬判 verdict 照录');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiCaiboFenlunNotes = assessCaiboFenlun(ziweiChart); // 3.2l B3171');
  });

  it('锁2 基行触达：紫微丰足+廉贞申寅 dizhi+破军子午', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessCaiboFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('财帛');
      expect(n.note).toContain('财帛宫');
      expect(n.note).toContain('《全书》卷二');
    }
    expect(CAIBO_TABLE.some((r) => r.star === '廉贞' && r.dizhi?.includes('申'))).toBe(true);
    expect(CAIBO_TABLE.some((r) => r.star === '破军' && r.dizhi?.includes('子'))).toBe(true);
  });

  it('锁3 拆行对：左辅右弼/魁钺 同 quote 拆行+廉贞 needSha 火星+武曲 needShaAny', () => {
    expect(CAIBO_TABLE.filter((r) => r.star === '左辅' && r.quote.startsWith('左辅右弼')).length).toBe(1);
    expect(CAIBO_TABLE.filter((r) => r.star === '右弼' && r.quote.startsWith('左辅右弼')).length).toBe(1);
    expect(CAIBO_TABLE.filter((r) => r.star === '天魁' || r.star === '天钺').length).toBe(2);
    expect(CAIBO_TABLE.some((r) => r.star === '廉贞' && r.needSha === '火星')).toBe(true);
    expect(CAIBO_TABLE.some((r) => r.star === '武曲' && r.needShaAny)).toBe(true);
  });

  it('锁4 文曲无亮度判据负断言+太阴天机 needNoMiaoWang+天府 needKeQuan', () => {
    expect(CAIBO_TABLE.some((r) => r.star === '文曲' && (r.needMiaoWang || r.needXian))).toBe(false);
    expect(CAIBO_TABLE.some((r) => r.star === '天机' && r.companion === '太阴' && r.needNoMiaoWang)).toBe(true);
    expect(CAIBO_TABLE.some((r) => r.star === '天府' && r.companion === '廉贞' && r.needKeQuan)).toBe(true);
  });
});
