/**
 * B3031 十干体性论+二行诗锁（《三命通会》卷四「论十干坐支兼得月时及行运吉防」L981-1021）
 * ① 十干全覆盖（每干体性+所属二行诗）；② verbatim 语证锚；③ 接线出注（comprehensive_report huaqiNotes）；
 * ④ 卷三收尾格段（L934-988）对拍定谳：名词全在库（破宅/吞啖/破禄/桃花咸池/亡劫/孤辰）——不立新条；
 * ⑤ 查重：与 B1807-B1815 用神/B1793 六日诗/B2071 金鼎赋/B2329 论性情/DAYMASTER_PERSONALITY 域不同批。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  TIGAN_TIXING,
  ERXING_SHI,
  assessTiganTixing,
} from '../../src/engine/bazi/bazi_tigan_tixing.ts';

const ROOT = resolve(__dirname, '../..');
const TONGHUI = readFileSync(resolve(ROOT, 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
const REPORT = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');

describe('b3031 十干体性论+二行诗', () => {
  it('十干全覆盖：每干均有体性+所属二行诗', () => {
    const gans = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const g of gans) {
      const r = assessTiganTixing(g);
      expect(r, `日干${g}应有体性`).not.toBeNull();
      expect(r!.tixing.gan).toBe(g);
      expect(r!.tixing.bodyQuote.length).toBeGreaterThan(8);
      expect(r!.poem.lines.length).toBe(4);
      expect(r!.poem.gong).toContain(g);
    }
    expect(Object.keys(TIGAN_TIXING).length).toBe(10);
    expect(ERXING_SHI.length).toBe(5);
  });

  it('体性 verbatim 语证锚逐干对通会原文', () => {
    const anchors: [string, string][] = [
      ['甲', '乃栋梁之材'],
      ['乙', '为生气之木'],
      ['丙', '乃太阳之正气'],
      ['丁', '为凡火可制万物'],
      ['戊', '乃隄岸城墙之土'],
      ['己', '为田地山园之土'],
      ['庚', '要见丁火制之方能成器'],
      ['辛', '乃水银硃砂赤碧珍珠之类'],
      ['壬', '乃甘泽长流之水'],
      ['癸', '乃大海无涯之水'],
    ];
    for (const [g, seg] of anchors) {
      expect(TIGAN_TIXING[g].bodyQuote, `${g}体性锚`).toContain(seg);
      expect(TONGHUI, `${g}体性锚应出通会原文`).toContain(seg);
    }
  });

  it('二行诗五首 verbatim 对通会', () => {
    expect(TONGHUI).toContain('甲乙贵乎木得宜');
    expect(TONGHUI).toContain('冬夏西行发福基');
    expect(TONGHUI).toContain('丙丁日主火为根');
    expect(TONGHUI).toContain('纵然富贵不周全');
    expect(TONGHUI).toContain('戊巳日干寻水木');
    expect(TONGHUI).toContain('徳润身兮富润屋');
    expect(TONGHUI).toContain('庚辛日主号金干');
    expect(TONGHUI).toContain('东西运歩定居官');
    expect(TONGHUI).toContain('壬癸日生水为主');
    expect(TONGHUI).toContain('冬夏东行为得所');
    // 库内表与语料一致（每诗首句）
    for (const p of ERXING_SHI) {
      expect(TONGHUI).toContain(p.lines[0]);
    }
  });

  it('忌注记登记（行运细法不机判仅注记）', () => {
    expect(TIGAN_TIXING['甲'].caution).toContain('忌寅午戌合局及透丁火');
    expect(TIGAN_TIXING['庚'].caution).toContain('金沉水底');
    expect(TIGAN_TIXING['辛'].caution).toContain('珠坠炉');
    expect(TIGAN_TIXING['癸'].caution).toContain('大忌辰戌丑未运');
    expect(TONGHUI).toContain('如珠坠炉之喻秀而不实');
    expect(TONGHUI).toContain('金沉水底是不能成器');
  });

  it('接线：comprehensive_report 出注（体性+忌注记+二行诗）', () => {
    expect(REPORT).toContain("from './bazi_tigan_tixing.ts'");
    expect(REPORT).toContain('assessTiganTixing(chart.day.gan)');
    expect(REPORT).toContain('【三命通会·十干体性】');
    expect(REPORT).toContain('【三命通会·十干体性·忌注记】');
    expect(REPORT).toContain('二行诗】');
  });

  it('卷三收尾格段（L934-988）对拍定谳：名词全在库不立新条', () => {
    // 破宅=YZZD_058 / 吞啖=bazi_engine 注记+B1925 / 破禄=liushi_rishiduan / 桃花咸池 n001 / 亡劫 x149 / 孤辰 m007
    const lib = readFileSync(resolve(ROOT, 'src/engine/bazi/shensha_lib.ts'), 'utf-8');
    expect(lib).toContain("id: 'x149'"); // 真亡劫
    expect(lib).toContain("id: 'n001'"); // 咸池桃花
    expect(lib).toContain("id: 'm007'"); // 孤辰
    const rishiduan = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_liushi_rishiduan.ts'), 'utf-8');
    expect(rishiduan).toContain('破禄');
    expect(TONGHUI).toContain('凡干支战鬭降伏刑冲破合乃神煞中之最要者');
  });

  it('不评分红线：tixing 模块无 score 字段（纯注记级）', () => {
    const mod = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_tigan_tixing.ts'), 'utf-8');
    expect(mod).not.toMatch(/score\s*[:=]/);
    expect(mod).toContain('纯注记级');
  });
});
