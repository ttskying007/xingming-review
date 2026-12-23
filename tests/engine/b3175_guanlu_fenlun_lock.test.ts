import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessGuanluFenlun,
  GUANLU_TABLE,
  GUANLU_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3175 官禄宫分论锁', () => {
  it('锁1 表结构 125 行+源码锚+runner 接线+斗君/定官诗登记+安星律勘误', () => {
    expect(GUANLU_TABLE_SIZE).toBe(125);
    expect(GUANLU_TABLE.length).toBe(125);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3175 官禄宫分论表（@62945-65034 51 句忠实拆行：句 1-23 分论）');
    expect(src).toContain('句 24 斗君流年域登记不装=B3156 口径');
    expect(src).toContain('定官诗 5 首（定公卿/定两官府/定文官/定武官/定曹吏）格律判言登记不装留后评');
    expect(src).toContain('武曲陷宫不可达（陀铃劫忌面随之）');
    expect(src).toContain('天同太阳永不同宫');
    expect(src).toContain('廉贞紫微永不同宫');
    expect(src).toContain('右弼文曲不同宫（辅弼不同宫+辰戌丑未分居）');
    expect(src).toContain('文曲庙旺/左辅入庙二行去亮度判据改纯照录');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiGuanluFenlunNotes = assessGuanluFenlun(ziweiChart); // 3.2p B3175');
  });

  it('锁2 基行触达+官禄宫映射+紫微魁钺拆行+贪狼火铃双面', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessGuanluFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('官禄');
      expect(n.note).toContain('官禄宫');
    }
    expect(GUANLU_TABLE.filter((r) => r.star === '紫微' && ['天魁', '天钺'].includes(r.companion ?? '')).length).toBe(2);
    expect(GUANLU_TABLE.filter((r) => r.star === '贪狼' && r.needSha && r.needMiao).length).toBe(2);
  });

  it('锁3 dizhi 数组判据行（巨门天机卯酉双面+天梁午）', () => {
    expect(GUANLU_TABLE.some((r) => r.star === '巨门' && r.companion === '天机' && r.dizhi?.includes('卯'))).toBe(true);
    expect(GUANLU_TABLE.some((r) => r.star === '巨门' && r.companion === '天机' && r.dizhi?.includes('酉'))).toBe(true);
    expect(GUANLU_TABLE.some((r) => r.star === '天梁' && r.dizhi?.includes('午'))).toBe(true);
  });

  it('锁4 负断言：安星律删行不装+needNoSha 近似行在', () => {
    expect(GUANLU_TABLE.some((r) => r.star === '天同' && r.companion === '太阳')).toBe(false);
    expect(GUANLU_TABLE.some((r) => r.star === '廉贞' && r.companion === '紫微')).toBe(false);
    expect(GUANLU_TABLE.some((r) => r.star === '右弼' && r.companion === '文曲')).toBe(false);
    expect(GUANLU_TABLE.some((r) => r.star === '武曲' && r.needXian)).toBe(false);
    expect(GUANLU_TABLE.some((r) => r.star === '擎羊' && r.needXian)).toBe(false);
    expect(GUANLU_TABLE.some((r) => r.star === '火星' && r.needXian)).toBe(false);
    expect(GUANLU_TABLE.some((r) => r.star === '铃星' && r.needXian)).toBe(false);
    expect(GUANLU_TABLE.filter((r) => r.needNoSha).length).toBe(3);
  });
});
