/**
 * B1261 — 协纪辨方书《历例》月支系四条落表锁（x048 死气 / x070 九空 / x085 天火 / x090 天狱）
 *
 * 语料：docs/gj/txt/xieji_bianfang.txt（协纪辨方书义例三/四在仓）引《历例》《神枢经》《广圣历》《玉帐经》：
 *  - 死气：神枢经「无气之辰，其日忌战斗征伐疗病求医安置产室经营栽植」+李鼎祚「常居月建前四辰」
 *    +曹震圭临官前死位例（二月建卯帝旺辰衰巳病午死未）。→ custom:siqi（月支+4）
 *  - 九空：广圣历「月内杀神也，其日忌修造仓库出入货财」+历例「正月在辰逆行四季」+曹震圭墓库破散说
 *    （辰冲戌、丑冲未…）。→ custom:jiukong（辰丑戌未轮）
 *  - 天火：玉帐经「月中凶神，忌苫盖筑垒垣墙振旅兴师会亲娶妇」+历例「正月在子顺行四仲」
 *    （按语疑应逆行——异说照录，正文历例为准）。→ custom:tianhuo（子卯午酉轮）
 *  - 天狱：神枢经「月中禁神，忌献封章兴词讼赴任征讨」；按语采曹震圭「天狱即月灾煞应逆行四仲，
 *    顺行者流传之误」→ custom:tianyu（子酉午卯轮＝月支三合局灾煞位）。
 * 先例：x142 天吏（正月起酉逆行四仲，B246 落表）同式。四条 base 均由旧「年支」勘正为「月支」。
 * 快照：na 125→121、alias 6 不变、total 358 不变、可算 233→237。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// 命盘月支 = 建月（正月建寅）。四柱其余位不落目标支，柱命中唯一。
const mk = (monthZhi: string, dayZhi: string) => ({
  yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi,
  dayGan: '丁', dayZhi, hourGan: '甲', hourZhi: '子',
} as never);

// 目标支置于日柱，命中应记在日柱
const hitZhi = (monthZhi: string, dayZhi: string, id: string) =>
  calcShensha(mk(monthZhi, dayZhi)).filter((r) => r.id === id && r.trigger.includes('日柱')).length;

describe('B1261 月支系四条落表（协纪历例）', () => {
  it('x048 死气＝custom:siqi，月建前四辰（曹震圭二月建卯死在未例）', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'x048')!;
    expect(d.method).toBe('custom:siqi');
    expect(d.base).toBe('月支');
    expect(hitZhi('卯', '未', 'x048')).toBe(1);   // 二月建卯 → 未
    expect(hitZhi('寅', '午', 'x048')).toBe(1);   // 正月 → 午
    expect(hitZhi('子', '辰', 'x048')).toBe(1);   // 十一月 → 辰
    expect(hitZhi('未', '丑', 'x048')).toBe(0);   // 亥？未+4=亥 → 未月不落未
  });

  it('x070 九空＝custom:jiukong，正月辰逆行四季（辰丑戌未轮）', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'x070')!;
    expect(d.method).toBe('custom:jiukong');
    expect(d.base).toBe('月支');
    expect(hitZhi('寅', '辰', 'x070')).toBe(1);   // 正月 → 辰
    expect(hitZhi('卯', '丑', 'x070')).toBe(1);   // 二月 → 丑
    expect(hitZhi('辰', '戌', 'x070')).toBe(1);   // 三月 → 戌
    expect(hitZhi('巳', '未', 'x070')).toBe(1);   // 四月 → 未
    expect(hitZhi('午', '辰', 'x070')).toBe(1);   // 五月 → 辰（轮）
    expect(hitZhi('酉', '卯', 'x070')).toBe(0);   // 八月（酉）→ 卯 不在轮
  });

  it('x085 天火＝custom:tianhuo，正月子顺行四仲（子卯午酉轮）', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'x085')!;
    expect(d.method).toBe('custom:tianhuo');
    expect(d.base).toBe('月支');
    expect(hitZhi('寅', '子', 'x085')).toBe(1);   // 正月 → 子
    expect(hitZhi('卯', '卯', 'x085')).toBe(1);   // 二月 → 卯
    expect(hitZhi('辰', '午', 'x085')).toBe(1);   // 三月 → 午
    expect(hitZhi('巳', '酉', 'x085')).toBe(1);   // 四月 → 酉
    expect(hitZhi('午', '子', 'x085')).toBe(1);   // 五月 → 子（轮）
    expect(hitZhi('未', '丑', 'x085')).toBe(0);   // 六月（未）→ 丑 不在四仲
  });

  it('x090 天狱＝custom:tianyu，月灾煞逆行四仲（子酉午卯轮，协纪采曹震圭勘误说）', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'x090')!;
    expect(d.method).toBe('custom:tianyu');
    expect(d.base).toBe('月支');
    expect(hitZhi('寅', '子', 'x090')).toBe(1);   // 正月 → 子（寅午戌局灾煞位）
    expect(hitZhi('卯', '酉', 'x090')).toBe(1);   // 二月 → 酉（亥卯未局）
    expect(hitZhi('辰', '午', 'x090')).toBe(1);   // 三月 → 午（申子辰局）
    expect(hitZhi('巳', '卯', 'x090')).toBe(1);   // 四月 → 卯（巳酉丑局）
    expect(hitZhi('午', '子', 'x090')).toBe(1);   // 五月 → 子（轮）
    expect(hitZhi('未', '丑', 'x090')).toBe(0);   // 六月 → 丑 不在四仲
  });

  it('语证锚：神枢经/广圣历/玉帐经/历例原文入 lib', () => {
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('常居月建前四辰');
    expect(lib).toContain('正月在辰逆行四季');
    expect(lib).toContain('正月在子顺行四仲');
    expect(lib).toContain('月灾煞应逆行四仲');
  });

  it('天符/天鸡/地鸡/雷霆维持 na（黄道别名/星官语/俗术讥语）', () => {
    for (const id of ['x058', 'x073', 'x074', 'x052']) {
      expect(SHENSHA_LIB.find((e) => e.id === id)!.method).toBe('na');
    }
  });

  it('快照：total 375 / na 101 / alias 7 / 可算 268（B3023 统一世代）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268); // B3023 世代同步（非别名非na）
  });

  it('calc 头注计数同步（B1364 同步：na=101 / 259 条）', () => {
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
