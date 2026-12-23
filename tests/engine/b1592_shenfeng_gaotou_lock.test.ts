/**
 * B1592 永久锁：神峰通考·盖头说实装（方向 A 语证实装）
 *
 * 典据（docs/gj/txt/shenfeng_tongkao.txt L39-42）：张楠盖头说——
 *   ①「凡有所害之物，露出头面，便是动物，就能作害」（病透干=作害）；
 *   ②行运「壬癸水盖在申酉头上，便不好也」（运干克药神=盖头凶）；
 *   ③「甲乙木盖了头也，便好了」（运干=药=盖头吉）；
 *   ④「其水被丙丁盖了头，亦不能为害」（运干药盖头→支中病神失效）。
 * 实装（bazi_gaotou.ts）：assessGaotou(chart, dayunList) 复用
 *   analyzeBingYao 病药单源 + ZHI_CANG_GAN 藏干单源，对每步大运判定
 *   运干—运支主气盖头效应（吉/凶/平三值+逐条原文锚 reason）。
 * 限域登记：仅「运干—运支」二元盖头（原文全部例证域）；原局干支互盖
 *   原文无运程判例，不外推；大运详批 UI 接线后续批（诚实说明差距）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi, ZHI_CANG_GAN } from '../../src/engine/bazi/bazi_engine.ts';
import { assessGaotou, GAOTOU_RULE_BASIS } from '../../src/engine/bazi/bazi_gaotou.ts';

const SF = readFileSync(resolve(__dirname, '../../docs/gj/txt/shenfeng_tongkao.txt'), 'utf-8');

// 探针场景（乙日干木过旺）：病=木、药=金（analyzeBingYao 单源结果）
const chart = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as never;

describe('B1592 神峰通考·盖头说实装', () => {
  it('锁1 引文锚：原文三例在场+模块 ruleBasis 收录同源引文', () => {
    expect(SF).toContain('盖头说');
    expect(SF).toContain('壬癸水盖在申酉头上');
    expect(SF).toContain('甲乙木盖了头也');
    expect(SF).toContain('其水被丙丁盖了头，亦不能为害');
    expect(GAOTOU_RULE_BASIS).toContain('露出头面');
    expect(GAOTOU_RULE_BASIS).toContain('壬癸水盖在申酉头上');
  });

  it('锁2 行为：病透头凶/克药凶/药盖头吉/支病被盖不能为害', () => {
    const r = assessGaotou(chart, [
      { ganzhi: '甲戌' },  // 甲=木=病透头 → 凶（原文例①语义）
      { ganzhi: '丙子' },  // 丙=火克药金 → 凶（原文例②语义）
      { ganzhi: '庚子' },  // 庚=金=药盖头 → 吉
      { ganzhi: '辛卯' },  // 辛=金药，支卯主气乙=木病 → 吉+不能为害（原文例④）
      { ganzhi: '壬申' },  // 壬=水与病药无盖头关系 → 平
    ]);
    const v = Object.fromEntries(r.steps.map((s) => [s.ganzhi, s.verdict]));
    expect(r.bingElement).toBe('木');
    expect(r.yaoElement).toBe('金');
    expect(v['甲戌']).toBe('凶');
    expect(v['丙子']).toBe('凶');
    expect(v['庚子']).toBe('吉');
    expect(v['辛卯']).toBe('吉');
    expect(r.steps.find((s) => s.ganzhi === '辛卯')?.reason).toContain('不能为害');
    expect(v['壬申']).toBe('平');
  });

  it('锁3 单源：复用 ZHI_CANG_GAN 藏干表 + analyzeBingYao 病药（不复制实现）', () => {
    expect(ZHI_CANG_GAN['卯']).toEqual(['乙']);
    // 模块内不得重新定义藏干映射表（单一来源 b741 先例）
    const MOD = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_gaotou.ts'), 'utf-8');
    expect(MOD).toContain("import { ZHI_CANG_GAN } from './bazi_engine.ts'");
    expect(MOD).toContain("import { analyzeBingYao } from './bazi_bingyao.ts'");
    expect(MOD).not.toMatch(/const\s+CANGGAN|藏干映射表\s*=/);
  });
});
