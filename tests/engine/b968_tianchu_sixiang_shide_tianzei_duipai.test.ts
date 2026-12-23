/**
 * B968 永久测试：天厨 / 四相 / 时德 / 天贼 落表（na→custom，对齐宫层既有裁定）
 *
 * 背景（`na` 缺口推进，遵 B966/B967 方法：**先查宫层先例 → 对齐口径 → base 勘正 → 三面对拍**）：
 *   四者宫层**均已有实现与裁定**——
 *   · **天厨**（j018）：宫层 B263 —— 《三命通会·论天厨》「食神禄位为天厨」（甲巳乙午丙子
 *     丁巳戊午己申庚寅辛午壬酉癸亥）+《星学大成》同文；取**年干或日干**禄位（以日为主年并参）。
 *   · **四相**（j045）：宫层 B249 ——《协纪辨方书·历例》「春丙丁、夏戊己、秋壬癸、冬甲乙」
 *     + 曹震圭我生者例 ⇒ **月支季节**定干组、比**日干**（B249 勘误：夏组庚辛为误）。
 *   · **时德**（j037）：宫层 B249 —— 总要历「四时天德者春午夏辰秋子冬寅」+ 星历考元按语
 *     「四相取天干、时德取地支」⇒ 月支 → 支位。
 *   · **天贼**（x049）：宫层表（月建逆行一位：寅月丑、卯月子 … 丑月寅）⇒ 月支 → 支位。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const TIANCHU: Record<string, string> = {
  甲: '巳', 乙: '午', 丙: '子', 丁: '巳', 戊: '午',
  己: '申', 庚: '寅', 辛: '午', 壬: '酉', 癸: '亥',
};
const SHIDE: Record<string, string> = {
  寅: '午', 卯: '午', 辰: '午', 巳: '辰', 午: '辰', 未: '辰',
  申: '子', 酉: '子', 戌: '子', 亥: '寅', 子: '寅', 丑: '寅',
};
const TIANZEI: Record<string, string> = {
  寅: '丑', 卯: '子', 辰: '亥', 巳: '戌', 午: '酉', 未: '申',
  申: '未', 酉: '午', 戌: '巳', 亥: '辰', 子: '卯', 丑: '寅',
};
const SIXIANG_SEASON = (mz: string) =>
  ['寅', '卯', '辰'].includes(mz) ? 0 : ['巳', '午', '未'].includes(mz) ? 1
    : ['申', '酉', '戌'].includes(mz) ? 2 : 3;
const SIXIANG_GROUP = [['丙', '丁'], ['戊', '己'], ['壬', '癸'], ['甲', '乙']];

const libHit = (name: string, over: Parameters<typeof calcShensha>[0], pillar: string) =>
  calcShensha(over).some((r) => r.name === name && r.trigger.includes(pillar));

describe('B968 天厨/四相/时德/天贼 落表', () => {
  it('lib 四条目改 custom 且 base 勘正', () => {
    const expectMap: Array<[string, string, string, string]> = [
      ['j018', '天厨', 'custom:tianchu', '年干·日干'],
      ['j037', '时德', 'custom:shide', '月支'],
      ['j045', '四相', 'custom:sixiang', '月支·日干'],
      ['x049', '天贼', 'custom:tianzei', '月支'],
    ];
    for (const [id, name, method, base] of expectMap) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.name).toBe(name);
      expect(def.method).toBe(method);
      expect(def.base).toBe(base);
    }
  });

  it('天厨 语料十干表 + 双基准（年干或日干）', () => {
    for (const g of TIANGAN) {
      // 年干命中
      const byYear = libHit('天厨', {
        yearGan: g, yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: TIANCHU[g] as never,
      }, '时柱');
      expect(byYear, `${g} 年干应命中 ${TIANCHU[g]}`).toBe(true);
      // 日干命中（年干取无关值）
      const otherY = TIANGAN.find((x) => x !== g && TIANCHU[x] !== TIANCHU[g])!;
      const byDay = libHit('天厨', {
        yearGan: otherY, yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: g, dayZhi: '子', hourGan: '甲', hourZhi: TIANCHU[g] as never,
      }, '时柱');
      expect(byDay, `${g} 日干应命中 ${TIANCHU[g]}`).toBe(true);
    }
  });

  it('时德 / 天贼：12 月支位表（宫层表口径）', () => {
    for (const mz of BRANCHES) {
      const shide = libHit('时德', {
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: SHIDE[mz] as never,
      }, '时柱');
      expect(shide, `时德 月${mz}`).toBe(true);
      const tianzei = libHit('天贼', {
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: TIANZEI[mz] as never,
      }, '时柱');
      expect(tianzei, `天贼 月${mz}`).toBe(true);
    }
  });

  it('四相：季节干组比日干（春丙丁/夏戊己/秋壬癸/冬甲乙）', () => {
    for (const mz of BRANCHES) {
      const group = SIXIANG_GROUP[SIXIANG_SEASON(mz)];
      for (const g of TIANGAN) {
        const hit = libHit('四相', {
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: g, dayZhi: '子', hourGan: '甲', hourZhi: '戌',
        }, '月柱');
        expect(hit, `四相 月${mz} 日干${g}`).toBe(group.includes(g));
      }
    }
  });

  it('三面一致：宫层 ⇔ 计分库（时德/天贼 12 月支 × 12 支；四相含日干维）', () => {
    let checked = 0;
    for (const mz of BRANCHES) {
      for (const z of BRANCHES) {
        const palaceS = calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌');
        const libS = libHit('时德', {
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }, '时柱');
        expect(palaceS.includes('时德'), `时德 月${mz} 支${z}`).toBe(libS);
        const palaceZ = calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌');
        const libZ = libHit('天贼', {
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }, '时柱');
        expect(palaceZ.includes('天贼'), `天贼 月${mz} 支${z}`).toBe(libZ);
        checked += 2;
      }
    }
    // 四相：日干维（3 干抽样 × 12 月 × 12 支）
    for (const g of ['丙', '戊', '壬', '甲'] as const) {
      for (const mz of BRANCHES) {
        const palace = calculatePalaceShensha('子', '子', '子', g, '甲', mz, '戌');
        const lib = libHit('四相', {
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: g, dayZhi: '子', hourGan: '甲', hourZhi: '子',
        }, '月柱');
        expect(palace.includes('四相'), `四相 日干${g} 月${mz}`).toBe(lib);
        checked++;
      }
    }
    expect(checked).toBe(288 + 48);
  });

  it('计数注记（na 132 / 可算 225；B986 六条对齐后）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条') /* B3253 宽化：B3009-B3028 后续批次落表 268（376-na101-alias7） */;
  });
});
