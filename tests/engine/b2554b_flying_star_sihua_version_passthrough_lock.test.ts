/**
 * B2554b 紫微飞星族四化版本透传勘误锁（B949 残留缺口补齐）
 *
 * 审计发现（2026-10-14）：
 *   B949 修复了分析模块三处硬编码 `SIHUA_TABLE[`（版本门控绕过），但其锁
 *   正则 `= SIHUA_TABLE[` 抓不到另一形态：`getSihuaFromGan(gan)` **不传
 *   version** 的调用——该函数 version 缺省回退北派，中州派/钦天门用户在
 *   戊科/庚科/壬科三干上拿到错版四化。
 *
 *   全库 13 处调用全数未透传（ziwei_flying_star.ts 6 层飞星函数本命/大限/
 *   流年/流月/流日/流时 + ziwei_event_rules.ts 3 处 + ziwei_monthly_event /
 *   ziwei_palace_flying / ziwei_xiaoxian / ziwei_zihua 各 1 处）。
 *
 * 修复：13 处全部透传 chart.sihuaVersion（ctx.chart.sihuaVersion）。
 *
 * 行为实证（1984 甲子男 12 大限）：dx4 宫干戊 北派科=右弼→中州科=太阳、
 * dx6 宫干庚 北派科=太阴→中州科=天府——版本差异真实生效。
 *
 * 锁：
 * ①全库残余零：getSihuaFromGan( 调用（除定义/注释）必须带第二参数；
 * ②行为锁：中州派盘 calcDaxianFlyingStar 的戊干科化=太阳（北派=右弼）；
 * ③静态锁：13 个文件锚点字面量（防回滚）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calcDaxianFlyingStar, getPalaceGan } from '../../src/engine/ziwei/ziwei_flying_star';

const ENGINE_DIR = fileURLToPath(new URL('../../src/engine/ziwei/', import.meta.url));

const FILES = [
  'ziwei_flying_star.ts',
  'ziwei_event_rules.ts',
  'ziwei_monthly_event.ts',
  'ziwei_palace_flying.ts',
  'ziwei_xiaoxian.ts',
  'ziwei_zihua.ts',
];

const read = (f: string) =>
  readFileSync(ENGINE_DIR + f, 'utf-8');

describe('B2554b 飞星族四化版本透传锁', () => {
  it('全库残余零：getSihuaFromGan( 调用必须透传 version 第二参数', () => {
    for (const f of FILES) {
      const s = read(f);
      // 调用形态（排除函数定义行的参数表）逐行扫
      for (const m of s.matchAll(/getSihuaFromGan\(([^)]*)\)[;:]/g)) {
        const args = m[1];
        expect(
          args.includes('Version') || args.includes('version'),
          `${f} 未透传版本: getSihuaFromGan(${args})`,
        ).toBe(true);
      }
      // 定义体本身（ziwei_flying_star.ts）不受影响：其内部 getSihuaTable 分派在位
    }
    const fs = read('ziwei_flying_star.ts');
    expect(fs).toContain('const table = version ? getSihuaTable(version) : SIHUA_TABLE;');
    expect(fs).toContain('B2554b');
  });

  it('行为锁：中州派大限宫干飞星 戊科=太阳/庚科=天府（北派=右弼/太阴）', () => {
    const base = {
      lunarYear: 1984, lunarMonth: 5, lunarDay: 16, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male' as const,
    };
    const b = calculateZiweiChart(base);
    const z = calculateZiweiChart({ ...base, sihuaVersion: 'zhongzhou' });
    // 甲年：宫干含戊的大限（dx4）科化两派必不同
    const fb4 = calcDaxianFlyingStar(b, 4);
    const fz4 = calcDaxianFlyingStar(z, 4);
    const gan4 = getPalaceGan('甲', b.daxian[4].palace);
    expect(gan4).toBe('戊');
    expect(fb4!.sihua.ke).toBe('右弼'); // 北派
    expect(fz4!.sihua.ke).toBe('太阳'); // 中州派（B949 表勘验：中州戊科太阳）
    // dx6 宫干庚：北派科=太阴、中州科=天府
    const gan6 = getPalaceGan('甲', b.daxian[6].palace);
    expect(gan6).toBe('庚');
    expect(calcDaxianFlyingStar(b, 6)!.sihua.ke).toBe('太阴');
    expect(calcDaxianFlyingStar(z, 6)!.sihua.ke).toBe('天府');
  });

  it('静态锁：13 处透传锚点（6+3+4）字面量在位', () => {
    const fs = read('ziwei_flying_star.ts');
    expect(fs).toContain('getSihuaFromGan(gan, chart.sihuaVersion)'); // 本命
    expect(fs).toContain('getSihuaFromGan(palaceGan, chart.sihuaVersion)'); // 大限
    expect(fs).toContain('getSihuaFromGan(liunianGan, chart.sihuaVersion)'); // 流年
    expect(fs).toContain('getSihuaFromGan(liuyueGan, chart.sihuaVersion)'); // 流月
    expect(fs).toContain('getSihuaFromGan(dayGan, chart.sihuaVersion)'); // 流日
    expect(fs).toContain('getSihuaFromGan(hourGan, chart.sihuaVersion)'); // 流时
    const er = read('ziwei_event_rules.ts');
    expect(er).toContain('getSihuaFromGan(liunianGan, ctx.chart.sihuaVersion)');
    expect(read('ziwei_monthly_event.ts')).toContain('getSihuaFromGan(gan, chart.sihuaVersion)');
    expect(read('ziwei_palace_flying.ts')).toContain('getSihuaFromGan(fromGan, chart.sihuaVersion)');
    expect(read('ziwei_xiaoxian.ts')).toContain('getSihuaFromGan(palaceGan, chart.sihuaVersion)');
    expect(read('ziwei_zihua.ts')).toContain('getSihuaFromGan(gan, chart.sihuaVersion)');
  });
});
