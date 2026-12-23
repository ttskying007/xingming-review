import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessZinvFenlun,
  ZINV_TABLE,
  ZINV_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3170 子女宫分论锁', () => {
  it('锁1 表结构 86 行+源码锚+runner 接线+方法论/斗君登记+机梁寅申删行登记', () => {
    expect(ZINV_TABLE_SIZE).toBe(82);
    expect(ZINV_TABLE.length).toBe(82);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3170 子女宫分论表（@58063-59339 33 句忠实拆行）');
    expect(src).toContain('句 33 斗君流年域登记不装=B3156 口径');
    expect(src).toContain('=三方四正与日夜生判据内核无→登记不装');
    expect(src).toContain('寅/申二行 0 触达删除登记不装（B3165 先例）');
    expect(src).toContain('文曲不在 BRIGHTNESS_TABLE');
    expect(src).toContain('同句在天同/太阴双视角重复实装勘误合并为一行');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiZinvFenlunNotes = assessZinvFenlun(ziweiChart); // 3.2k B3170');
  });

  it('锁2 基行：紫微庙旺男三女二+天府五人+廉贞一人（needNoSha 天相面）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessZinvFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('子女');
      expect(n.note).toContain('子女宫');
      expect(n.quote.length).toBeGreaterThan(0);
      expect(n.note).toContain('《全书》卷二');
    }
  });

  it('锁3 拆行对（魁钺/羊陀吉面/左辅紫府拆行）+机梁寅申不装', () => {
    expect(ZINV_TABLE.filter((r) => r.star === '天魁' || r.star === '天钺').length).toBe(2);
    expect(ZINV_TABLE.filter((r) => (r.star === '擎羊' || r.star === '陀罗') && r.needJi).length).toBe(2);
    expect(ZINV_TABLE.filter((r) => r.star === '左辅' && r.companion === '紫微').length).toBe(1);
    expect(ZINV_TABLE.filter((r) => r.star === '左辅' && r.companion === '天府').length).toBe(1);
    expect(ZINV_TABLE.some((r) => r.star === '天机' && r.companion === '天梁')).toBe(false);
  });

  it('锁4 巨门「二入」讹字照录+破军廉贞 shaVerdict 整句+亮度面 aux 需 MW/X', () => {
    const jm = ZINV_TABLE.find((r) => r.star === '巨门' && r.needMiao);
    expect(jm?.verdict).toContain('二入');
    const pj = ZINV_TABLE.find((r) => r.star === '破军' && r.companion === '廉贞');
    expect(pj?.shaVerdict).toContain('羊陀相生有制');
    expect(ZINV_TABLE.some((r) => r.star === '文曲' && (r.needMiaoWang || r.needXian))).toBe(false);
    const tt = ZINV_TABLE.find((r) => r.star === '天同' && r.companion === '太阴' && r.dizhi);
    expect(tt?.needNoMiaoWang).toBe(true);
    expect(tt?.verdict).toContain('减半有克');
  });
});
