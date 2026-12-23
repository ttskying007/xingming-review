import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessNubuFenlun,
  NUBU_TABLE,
  NUBU_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3174 奴仆宫分论锁', () => {
  it('锁1 表结构 83 行+源码锚+runner 接线+斗君登记+安星律勘误+排印疑讹照录', () => {
    expect(NUBU_TABLE_SIZE).toBe(83);
    expect(NUBU_TABLE.length).toBe(83);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3174 奴仆宫分论表（@62080-62945 25 句忠实拆行）');
    expect(src).toContain('句 24-25 斗君流年域登记不装=B3156 口径');
    expect(src).toContain('廉贞天同永不同宫（廉贞组合仅府/贪/相/杀/破/武）→删行登记');
    expect(src).toContain('文曲 aux 无亮度→needMiao/needXian 二行删、合并照录行');
    expect(src).toContain('「天同天一心」排印疑讹照录');
    expect(src).toContain('「之奴婢」疑脱字照录');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiNubuFenlunNotes = assessNubuFenlun(ziweiChart); // 3.2o B3174');
  });

  it('锁2 基行触达+交友宫名映射', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessNubuFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('交友');
      expect(n.note).toContain('交友宫');
      expect(n.note).toContain('《全书》卷二');
    }
  });

  it('锁3 拆行面：紫微加擎羊/铃/陀三面拆行+空劫地空地拆行+七杀武廉同 quote 拆行', () => {
    expect(NUBU_TABLE.filter((r) => r.star === '紫微' && ['擎羊', '铃星', '陀罗'].includes(r.needSha ?? '')).length).toBe(3);
    expect(NUBU_TABLE.filter((r) => r.star === '紫微' && (r.needSha === '地空' || r.needSha === '地劫')).length).toBe(2);
    expect(NUBU_TABLE.filter((r) => r.star === '七杀' && r.quote === '武曲同背主廉贞欠力').length).toBe(2);
  });

  it('锁4 负断言：廉贞天同行不装+文曲 needMiao/needXian 不装', () => {
    expect(NUBU_TABLE.some((r) => r.star === '廉贞' && r.companion === '天同')).toBe(false);
    expect(NUBU_TABLE.some((r) => r.star === '文曲' && (r.needMiao || r.needXian))).toBe(false);
    expect(NUBU_TABLE.some((r) => r.star === '文曲' && r.verdict.includes('照录合并'))).toBe(true);
  });
});
