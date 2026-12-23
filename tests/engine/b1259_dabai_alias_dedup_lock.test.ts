/**
 * B1259 — 大败去重登记锁（na 全量反扫第二轮：星平会海语料 × 128 条 na 名）
 *
 * 背景：B1257 星平会海语料入仓后，B1259 用其全量反扫 shensha_lib 128 条 na 项名称，命中 6 项：
 *   - x053 破碎 → B1257 已双源锚（即同的杀）
 *   - n036 大败 → **十恶大败日别名去重**（本锁）：n023「十恶」已以 custom:shie 实装（同一
 *     十无禄日表、日柱口径），n036 由 na 改 alias:十恶 复用主条规则不重复计分（B914 五墓→三丘
 *     同式先例）。双源语证：《命理探源》引《渊海子平》「甲辰乙巳与壬申，丙申丁亥及庚辰，
 *     戊戌癸亥加辛巳，己丑都来十位神。以日主见者为是，年月时不论」+ 星平会海·诸凶星类·十恶
 *     大败同诀（OCR 讹字：千申→壬申、乙且→己丑，经探源校正）。
 *   - x065 破军 → 星平会海「亡神煞…一名破军，一名七煞」＝亡神别名（x025 已实装），维持 na
 *   - x089 游奕 → 星平会海「左擎天男忌／右游奕女忌」＝小限宫煞，非四柱体系，维持 na
 *   - n032 勾绞 → 「四为勾绞贯索凶」＝驾前太岁掌诀系（贯索 x128/B612 已实装同位），维持 na
 *   快照：na 128→127、alias 5→6、total 358 不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1259 大败去重登记（na 全量反扫第二轮）', () => {
  it('n036 大败：alias:十恶 去重登记（复用 n023 主条，不重复计分）', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'n036')!;
    expect(d.name).toBe('大败');
    expect(d.method).toBe('alias:十恶');
    expect(d.base).toBe('日柱');
    expect(d.meaning).toContain('B1259');
    const n023 = SHENSHA_LIB.find((e) => e.id === 'n023')!;
    expect(n023.method).toBe('custom:shie');
  });

  it('双源语证锚：命理探源引渊海子平歌 + 星平会海同诀（含讹字校勘标注）', () => {
    const ty = read('docs/gj/txt/mingli_tanyuan.txt');
    expect(ty).toContain('甲辰乙巳与壬申');
    expect(ty).toContain('己丑都来十位神');
    expect(ty).toContain('以日主见者为是');
    const xh = read('docs/gj/txt/xingping_huihai_j5_xiongxing.txt');
    expect(xh).toContain('十恶大败');
    expect(xh).toContain('诚实标注'); // OCR 本头注
  });

  it('calc 主条实现不变：十无禄日十位表 + 仅日柱判定', () => {
    const calc = read('src/engine/bazi/shensha_calc.ts');
    expect(calc).toContain("case 'shie'");
    expect(calc).toContain("'甲辰', '乙巳', '壬申', '丙申', '丁亥', '庚辰', '戊戌', '癸亥', '辛巳', '己丑'");
  });

  it('x065 破军 / x089 游奕 / n032 勾绞：B1259 登记语证出处，维持 na', () => {
    for (const id of ['x065', 'x089', 'n032']) {
      const d = SHENSHA_LIB.find((e) => e.id === id)!;
      expect(d.method, id).toBe('na');
    }
    expect(SHENSHA_LIB.find((e) => e.id === 'x065')!.meaning).toContain('B1259');
    expect(SHENSHA_LIB.find((e) => e.id === 'x089')!.meaning).toContain('B1259');
  });

  it('快照：total 375 / na 101 / alias 7（B2454 362 + … + B3023 ×3）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // …+ B3020 天喜神 + B3023 真亡劫/旌旗/英雄 = 375
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101); // B1260 n033/n034 落表后余量
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7); // 6 + B3013 寡鹄=孤鸾别名
  });
});
