/**
 * B3188 机巨行限歌四格锁（【论立命行限宫歌】巨门族 @76745）
 * 语料：《紫微斗数全书》wikisource 语料【论立命行限宫歌】篇（70524-79581 尾篇）
 * 「巨机居卯乙辛己丙至公卿  不贵即富，甲人平常何也，因甲禄到寅卯宫有擎羊破格耳。」
 * 「巨机酉上化吉者纵有财官也不终  如值孤贫多有寿，巨富即夭亡。加化忌尤凶，若太岁在迁移宫财官化禄。」
 * 安星律探针定谳（B3188）：机巨同宫仅卯/酉；甲年命卯擎羊实证（1990-1-4-11）；戊年机巨酉必带天机化忌。
 * 锁盘配方：上格=1985-1-4-11（己）；破格=1990-1-4-11（甲）；酉化吉=1984-2-19-6（戊）；酉化忌=1984-1-19-5（戊）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { ZIWEI_PATTERNS, detectPatterns } from '../../src/engine/ziwei/ziwei_patterns';

function chartOf(y: number, m: number, d: number, h: number) {
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return calculateZiweiChart({
    lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, gender: 'male',
    yearGan: STEMS[y % 10], yearZhi: ZHIS[y % 12],
  } as never);
}

describe('b3188 机巨行限歌四格锁', () => {
  it('锁1 源码锚+四格注册（巨机居卯/甲人破格/酉化吉不终/酉化忌尤凶）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    expect(src).toContain('B3188 机巨行限歌四格');
    for (const n of ['巨机居卯"', '巨机居卯甲人破格', '巨机酉上化吉不终', '巨机酉上加化忌尤凶']) {
      expect(src).toContain(`name: "${n.replace('"', '')}"`);
    }
    const names = ZIWEI_PATTERNS.map((p) => p.name);
    expect(names).toContain('巨机居卯');
    expect(names).toContain('巨机居卯甲人破格');
    expect(names).toContain('巨机酉上化吉不终');
    expect(names).toContain('巨机酉上加化忌尤凶');
    // 登记不装注释锚
    expect(src).toContain('机巨同宫安星律不可能在丑未');
  });

  it('锁2 巨机居卯上格——己年机巨坐命卯触发（1985-1-4-11），甲年不触发', () => {
    const c = chartOf(1985, 1, 4, 11);
    const mp = c.palaces[c.mingGong];
    expect(mp.mainStars).toContain('天机');
    expect(mp.mainStars).toContain('巨门');
    expect(mp.dizhi).toBe('卯');
    const p = ZIWEI_PATTERNS.find((x) => x.name === '巨机居卯')!;
    expect(detectPatterns(c).some((x: any) => x.name === '巨机居卯')).toBe(true);
    // 甲年机巨坐命卯（1990-1-4-11）不在上格 stemGroup
    const c2 = chartOf(1990, 1, 4, 11);
    expect(detectPatterns(c2).some((x: any) => x.name === '巨机居卯')).toBe(false);
  });

  it('锁3 巨机居卯甲人破格——1990-1-4-11 甲年擎羊在命触发；己年上格盘不触发', () => {
    const c = chartOf(1990, 1, 4, 11);
    const mp = c.palaces[c.mingGong];
    expect(mp.shaStars).toContain('擎羊'); // 甲禄到寅、擎羊在卯实证
    expect(detectPatterns(c).some((x: any) => x.name === '巨机居卯甲人破格')).toBe(true);
    const c2 = chartOf(1985, 1, 4, 11);
    expect(detectPatterns(c2).some((x: any) => x.name === '巨机居卯甲人破格')).toBe(false);
  });

  it('锁4 巨机酉上化吉不终+加化忌尤凶——戊年机巨坐命酉双触发（化科/化忌同宫）', () => {
    // 化吉盘：1984-2-19-6（戊，sihua=化科,化忌）
    const c1 = chartOf(1984, 2, 19, 6);
    const mp1 = c1.palaces[c1.mingGong];
    expect(mp1.dizhi).toBe('酉');
    expect((mp1.sihua || []).some((s: string) => ['化禄', '化权', '化科'].includes(s))).toBe(true);
    expect(detectPatterns(c1).some((x: any) => x.name === '巨机酉上化吉不终')).toBe(true);
    expect(detectPatterns(c1).some((x: any) => x.name === '巨机酉上加化忌尤凶')).toBe(true); // 戊年天机化忌必在命
    // 纯化忌盘：1984-1-19-5（戊，sihua=化忌 无吉化）
    const c2 = chartOf(1984, 1, 19, 5);
    expect(detectPatterns(c2).some((x: any) => x.name === '巨机酉上化吉不终')).toBe(false);
    expect(detectPatterns(c2).some((x: any) => x.name === '巨机酉上加化忌尤凶')).toBe(true);
  });
});
