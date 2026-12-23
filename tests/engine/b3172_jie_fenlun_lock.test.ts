import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessJieFenlun,
  JIE_TABLE,
  JIE_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3172 疾厄宫分论锁', () => {
  it('锁1 表结构 73 行+源码锚+runner 接线+方法论/斗君登记+安星律二删行', () => {
    expect(JIE_TABLE_SIZE).toBe(73);
    expect(JIE_TABLE.length).toBe(73);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3172 疾厄宫分论表（@60383-61189 23 句忠实拆行）');
    expect(src).toContain('句 1 方法论（命宫+疾厄宫双看）登记不装；句 22-23 斗君流年域登记不装');
    expect(src).toContain('破军=主星不在 shaStars（紫相辰组合破军不可能同宫）→删行登记');
    expect(src).toContain('武贪丑未皆「庙」needXian 永假（贪狼陷地不可能与武曲同宫）→删行登记');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiJieFenlunNotes = assessJieFenlun(ziweiChart); // 3.2m B3172');
  });

  it('锁2 基行触达+独守 needNoSha 近似标注', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessJieFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('疾厄');
      expect(n.note).toContain('疾厄宫');
      expect(n.note).toContain('《全书》卷二');
    }
    const dz = JIE_TABLE.find((r) => r.star === '文昌' && r.needNoSha);
    expect(dz?.verdict).toContain('独守面 needNoSha 近似');
  });

  it('锁3 拆行对：羊陀拆行/廉贞三 companion 同 verdict/羊铃 companion', () => {
    expect(JIE_TABLE.filter((r) => r.star === '武曲' && (r.companion === '擎羊' || r.companion === '陀罗')).length).toBe(2);
    expect(JIE_TABLE.filter((r) => r.star === '廉贞' && r.quote === '七杀破军天府同灾少').length).toBe(2);
    expect(JIE_TABLE.some((r) => r.star === '擎羊' && r.companion === '铃星')).toBe(true);
  });

  it('锁4 负断言：破军 needSha 行不装+武贪 needXian 行不装+化忌面照录', () => {
    expect(JIE_TABLE.some((r) => r.needSha === '破军')).toBe(false);
    expect(JIE_TABLE.some((r) => r.star === '武曲' && r.companion === '贪狼' && r.needXian)).toBe(false);
    const jm = JIE_TABLE.find((r) => r.star === '巨门' && r.quote.startsWith('加忌'));
    expect(jm?.verdict).toContain('不硬判照录');
  });
});
