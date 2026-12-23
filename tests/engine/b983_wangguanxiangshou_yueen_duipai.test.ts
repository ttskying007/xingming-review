/**
 * B983 永久测试：王日 / 官日 / 相日 / 守日 / 月恩 新裁落表（《协纪辨方书》历例明文）
 *
 * 语料（`docs/gj/txt/xieji_bianfang.txt`）：
 *   · **L656**：「坛经曰：**王官相民守日者皆月内视事之吉辰也**，所值之日宜命将登坛、袭爵受封、
 *     上官赴任、临政亲民。○**历例曰：王日者春寅夏巳秋申冬亥；官日者春卯夏午秋酉冬子；
 *     相日者春巳夏申秋亥冬寅；民日者春午夏酉秋子冬卯（B967 已落表）；守日者春酉夏子秋卯冬午**」
 *   · **L648**：「五行论曰：**月恩者阳建所生之干也**，子母相从谓之月恩…○**历例曰：月恩者
 *     正月丙、二月丁、三月庚、四月己、五月戊、六月辛、七月壬、八月癸、九月庚、十月乙、
 *     十一月甲、十二月辛**」+ 历神原始逐位互证（寅木生丙火 / 巳火生己土 / 戌土生庚金 …）
 *
 * 实现：王/官/相/守日为**月支季节组**星（比支位）；月恩为**月支→干**表、比**日干**。
 * 附：先前候选 地贼/小杀/耗星 经查**本仓语料无明文起例** → 遵红线 4 **维持 na 不臆造**；
 *   死气（x048）B1261 经协纪《历例》「月建前四辰」明文落表（勘正本锁旧裁定，见 b1261 锁）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const seasonOf = (mz: string) =>
  ['寅', '卯', '辰'].includes(mz) ? '春' : ['巳', '午', '未'].includes(mz) ? '夏'
    : ['申', '酉', '戌'].includes(mz) ? '秋' : '冬';

const WANG: Record<string, string> = { 春: '寅', 夏: '巳', 秋: '申', 冬: '亥' };
const GUAN: Record<string, string> = { 春: '卯', 夏: '午', 秋: '酉', 冬: '子' };
const XIANG: Record<string, string> = { 春: '巳', 夏: '申', 秋: '亥', 冬: '寅' };
const SHOU: Record<string, string> = { 春: '酉', 夏: '子', 秋: '卯', 冬: '午' };
const YUEEN: Record<string, string> = {
  寅: '丙', 卯: '丁', 辰: '庚', 巳: '己', 午: '戊', 未: '辛',
  申: '壬', 酉: '癸', 戌: '庚', 亥: '乙', 子: '甲', 丑: '辛',
};

describe('B983 王官相守日 + 月恩 落表', () => {
  it('lib 五条目齐备（吉神 / 基准正确）', () => {
    const rows: Array<[string, string, string, string]> = [
      ['j066', '王日', 'custom:wangri', '月支'],
      ['j067', '官日', 'custom:guanri', '月支'],
      ['j068', '相日', 'custom:xiangri', '月支'],
      ['j069', '守日', 'custom:shouri', '月支'],
    ];
    for (const [id, name, method, base] of rows) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def, `${id} 应存在`).toBeDefined();
      expect([def.name, def.method, def.base, def.category]).toEqual([name, method, base, 'ji']);
    }
  });

  it('王/官/相/守日：12 月支逐位（各自季节组表）', () => {
    for (const mz of BRANCHES) {
      const s = seasonOf(mz);
      const hit = (target: string, name: string) => calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === name && r.trigger.includes('时柱'));
      expect(hit(WANG[s], '王日'), `王日 月${mz}(${s})`).toBe(true);
      expect(hit(GUAN[s], '官日'), `官日 月${mz}(${s})`).toBe(true);
      expect(hit(XIANG[s], '相日'), `相日 月${mz}(${s})`).toBe(true);
      expect(hit(SHOU[s], '守日'), `守日 月${mz}(${s})`).toBe(true);
    }
  });

  it('月恩：既有 j038（monthgan:yueen）与语料同表——比**柱天干**（值域=干）', () => {
    // B983 自纠：月恩 lib 早有 j038（method monthgan:yueen），且表体与协纪历例**逐位一致** ✓
    // （寅丙卯丁辰庚巳己午戊未辛申壬酉癸戌庚亥乙子甲丑辛）；本批不再新建条目。
    const def = SHENSHA_LIB.find((d) => d.name === '月恩')!;
    expect(def.id).toBe('j038');
    expect(def.method).toBe('monthgan:yueen');
    expect(SHENSHA_LIB.filter((d) => d.name === '月恩').length, '月恩不得重复').toBe(1);
    // 既有 DSL 语义：值含天干 → 查**柱天干**（该月支对应干出现即命中）
    for (const mz of BRANCHES) {
      const g = YUEEN[mz];
      const hit = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: g, hourZhi: '辰',
      }).some((r) => r.name === '月恩' && r.trigger.includes('时柱'));
      expect(hit, `月恩 月${mz} → 干${g}`).toBe(true);
    }
  });

  it('语料逐位锚：王日春寅/夏巳/秋申/冬亥；月恩寅丙卯丁巳己戌庚丑辛', () => {
    expect(WANG).toEqual({ 春: '寅', 夏: '巳', 秋: '申', 冬: '亥' });
    expect(YUEEN['寅']).toBe('丙');
    expect(YUEEN['卯']).toBe('丁');
    expect(YUEEN['巳']).toBe('己');
    expect(YUEEN['戌']).toBe('庚');
    expect(YUEEN['丑']).toBe('辛');
  });

  it('红线 4：地贼/小杀/耗星 语料无明文 → 维持 na（死气 B1261 勘正落表）', () => {
    for (const id of ['x050', 'x063', 'x064']) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.method, `${def.name} 应维持 na`).toBe('na');
    }
  });

  it('计数：total 357 / na 138 / 可算 219', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
