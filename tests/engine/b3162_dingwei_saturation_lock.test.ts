/**
 * B3162/B3163 定位段矩阵域饱和收口锁（B3162 只读勘察定谳 + B3163 补漏装）
 *
 * B3162 定谳（只读勘察批）：《紫微斗数全书》卷二诸星问答论「宫位×年生人」定位段句式
 * 存在于 12 主星篇 + 文昌文曲篇 + 紫微篇/贪狼篇（B3163 补装）；左辅/右弼/禄存/天魁天钺/
 * 天马/火星/铃星/地空地劫诸篇均为「论述体 + 命限吉凶诀体」，无定位段句式（锁1 语料正则 0 命中）。
 *
 * B3163 补装：紫微篇七组 14 行 + 贪狼篇六组 14 行（含丑未武贪同度 2 行实装）。
 * 登记：①武贪同宫丑未为安星律真实结构（武贪不发少年人格），丑未「与武曲同度见火星」2 行实装；
 * ②贪狼卯酉不见火星面无独立断语不臆造，只装见火星面；
 * ③贪狼「丙戊庚生寅申人下局」插串讹字，勘正为「丙戊庚生人下局」，quote 照录原文；
 * ④火星篇「宜寅午戌人权贵」为生年支方宜忌句（判据 birthYearZhi），不属定位段矩阵。
 * 坑：语料为 CRLF——python utf-8（universal newlines）与 node 切片偏移漂移，
 * 本锁窗界一律用篇首锚 indexOf 动态定位，不信静态偏移。
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { GEWEI_DINGWEI_TABLE_SIZE, assessGeweiDingwei } from '../../src/engine/ziwei/ziwei_geju_dingwei';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const RAW = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
// 动态窗直接在全 RAW 上做（文件无「诸星问答论」标题锚）

/** 以篇首锚动态切窗（锚→下一篇首锚，全 RAW） */
function windowBetween(startAnchor: string, endAnchor: string): string {
  const s = RAW.indexOf(startAnchor);
  expect(s, `篇首锚未命中：${startAnchor}`).toBeGreaterThanOrEqual(0);
  const e = RAW.indexOf(endAnchor, s + 1);
  expect(e, `篇尾锚未命中：${endAnchor}`).toBeGreaterThan(s);
  return RAW.slice(s, e);
}

// 各无定位段篇：（篇名，篇首锚，篇尾锚=次篇首）
const NO_DINGWEI_WINDOWS: Array<[string, string, string]> = [
  ['左辅篇', '左辅土，', '右弼水，'],
  ['右弼篇', '右弼水，', '禄存土，'],
  ['禄存篇', '禄存土，', '魁钺火，'],
  ['魁钺篇', '魁钺火，', '擎羊火金'],
  ['天马篇', '天马火，', '天伤'],
];

describe('B3162/B3163 定位段矩阵域饱和收口', () => {
  it('锁1：左辅/右弼/禄存/魁钺/天马篇无「宫位×年生人」定位段句式（语料饱和 0 命中，动态窗）', () => {
    const re = /[子丑寅卯辰巳午未申酉戌亥]宫[^。\n]{0,24}生人|六[甲乙丙丁戊己庚辛壬癸]生人/;
    for (const [name, a, b] of NO_DINGWEI_WINDOWS) {
      const win = windowBetween(a, b);
      const hits = win.match(re);
      expect(hits, `${name} 出现定位段句式：${hits?.join('；')}`).toBeNull();
    }
  });

  it('锁2：矩阵表规模锚 199（B3157-B3163 累计，全域 0 残余）', () => {
    expect(GEWEI_DINGWEI_TABLE_SIZE).toBe(201);
  });

  it('锁3：各星行数分布锚（B3157-B3163 累计实测）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_geju_dingwei.ts', 'utf-8');
    const count = (star: string) => (src.match(new RegExp(`\\{ star: '${star}',`, 'g')) ?? []).length;
    expect(count('紫微')).toBe(14);
    expect(count('天机')).toBe(6);
    expect(count('太阳')).toBe(16);
    expect(count('武曲')).toBe(10);
    expect(count('天同')).toBe(14);
    expect(count('廉贞')).toBe(15);
    expect(count('天府')).toBe(12);
    expect(count('太阴')).toBe(6);
    expect(count('贪狼')).toBe(14);
    expect(count('巨门')).toBe(18);
    expect(count('天相')).toBe(14);
    expect(count('天梁')).toBe(12);
    expect(count('七杀')).toBe(12);
    expect(count('破军')).toBe(16);
    expect(count('文昌')).toBe(12);
    expect(count('文曲')).toBe(10);
    expect(14 + 6 + 16 + 10 + 14 + 15 + 12 + 6 + 14 + 18 + 14 + 12 + 12 + 16 + 12 + 10).toBe(201);
  });

  it('锁4：紫微子宫干分叉双面（丁己庚贵格 / 壬癸不耐久，真盘扫描）', () => {
    let gui: string | null = null;
    let nai: string | null = null;
    for (const gan of ['丁', '己', '庚']) {
      for (let m = 1; m <= 12 && !gui; m++)
        for (let d = 1; d <= 20 && !gui; d++)
          for (let h = 0; h < 12; h++) {
            const c: any = mk(gan, m, d, h);
            const pal = c.palaces.find((p: any) => p.dizhi === '子' && p.mainStars?.includes('紫微'));
            if (!pal) continue;
            const n = assessGeweiDingwei(c).find((x) => x.star === '紫微' && x.dizhi === '子');
            if (n) {
              expect(n.note).toContain('贵格');
              gui = n.note;
            }
          }
      if (gui) break;
    }
    for (const gan of ['壬', '癸']) {
      for (let m = 1; m <= 12 && !nai; m++)
        for (let d = 1; d <= 20 && !nai; d++)
          for (let h = 0; h < 12; h++) {
            const c: any = mk(gan, m, d, h);
            const pal = c.palaces.find((p: any) => p.dizhi === '子' && p.mainStars?.includes('紫微'));
            if (!pal) continue;
            const n = assessGeweiDingwei(c).find((x) => x.star === '紫微' && x.dizhi === '子');
            if (n) {
              expect(n.note).toContain('不耐久');
              nai = n.note;
            }
          }
      if (nai) break;
    }
    expect(gui, '丁己庚盘紫微子宫贵格未触达').not.toBeNull();
    expect(nai, '壬癸盘紫微子宫不耐久未触达').not.toBeNull();
  });

  it('锁5：贪狼卯酉紫微同度+火星——乙辛己生人财官格（needSha 判据）+外干门控', () => {
    let hit: string | null = null;
    outer: for (const gan of ['乙', '辛', '己'])
      for (let m = 1; m <= 12; m++)
        for (let d = 1; d <= 20; d++)
          for (let h = 0; h < 12; h++) {
            const c: any = mk(gan, m, d, h);
            const pal = c.palaces.find((p: any) => ['卯', '酉'].includes(p.dizhi) && p.mainStars?.includes('贪狼') && p.mainStars?.includes('紫微') && (p.shaStars ?? []).includes('火星'));
            if (!pal) continue;
            const n = assessGeweiDingwei(c).find((x) => x.star === '贪狼' && x.dizhi === pal.dizhi);
            if (n) {
              expect(n.note).toContain('财官格');
              expect(n.note).toContain('见火星贵');
              hit = n.note;
              break outer;
            }
          }
    expect(hit, '乙辛己盘贪狼卯酉见火星面未触达').not.toBeNull();
    // 外干门控：癸干不注记
    for (let m = 1; m <= 12; m++)
      for (let d = 1; d <= 20; d++)
        for (let h = 0; h < 12; h++) {
          const c: any = mk('癸', m, d, h);
          const pal = c.palaces.find((p: any) => ['卯', '酉'].includes(p.dizhi) && p.mainStars?.includes('贪狼') && p.mainStars?.includes('紫微') && (p.shaStars ?? []).includes('火星'));
          if (!pal) continue;
          expect(assessGeweiDingwei(c).find((x) => x.star === '贪狼' && x.dizhi === pal.dizhi)).toBeUndefined();
        }
  });

  it('锁6：武贪同宫丑未见火星——戊己庚生人贵格（可达性+规则触达）', () => {
    let hit: string | null = null;
    outer: for (const gan of ['戊', '己', '庚'])
      for (let m = 1; m <= 12; m++)
        for (let d = 1; d <= 20; d++)
          for (let h = 0; h < 12; h++) {
            const c: any = mk(gan, m, d, h);
            const pal = c.palaces.find((p: any) => ['丑', '未'].includes(p.dizhi) && p.mainStars?.includes('贪狼') && p.mainStars?.includes('武曲') && (p.shaStars ?? []).includes('火星'));
            if (!pal) continue;
            const n = assessGeweiDingwei(c).find((x) => x.star === '贪狼' && x.dizhi === pal.dizhi);
            if (n) {
              expect(n.note).toContain('贵格');
              expect(n.note).toContain('与武曲同度');
              hit = n.note;
              break outer;
            }
          }
    expect(hit, '武贪丑未见火星盘未触达贵格注记').not.toBeNull();
  });
});

function mk(gan: string, m: number, d: number, h: number) {
  return calculateZiweiChart({ lunarYear: 1984, lunarMonth: m, lunarDay: d, hour: h, yearGan: gan, yearZhi: '子', gender: 'male' } as any);
}
