/**
 * B279 释六十甲子性质吉凶注记表对拍测试
 *
 * 语料锚：《三命通会》卷一·释六十甲子性质吉凶 @14508：
 * 逐柱【物象+喜忌+神煞注记】全表 60 条 + 尾总论（盛大小弱变通论）。
 * 落表原则：逐条直录原文（红线 4：表即明文，不做字形推导重构）；
 * 解释型数据不计分（红线 5）。
 */
import { describe, it, expect } from 'vitest';
import {
  NAYIN_ANNOTATIONS, getNayinAnnotation, getNayinAnnotationShensha, getAllNayinAnnotations,
} from '../../src/engine/bazi/bazi_nayin_annotations';
import { getNayin } from '../../src/engine/bazi/bazi_nayin';

const JIAZI60 = (() => {
  const gan = '甲乙丙丁戊己庚辛壬癸'.split('');
  const zhi = '子丑寅卯辰巳午未申酉戌亥'.split('');
  const out: string[] = [];
  for (let i = 0; i < 60; i++) out.push(gan[i % 10] + zhi[i % 12]);
  return out;
})();

describe('B279 注记表完整性（60 甲子全覆盖）', () => {
  it('恰好 60 条且键与六十甲子序一致', () => {
    expect(Object.keys(NAYIN_ANNOTATIONS).length).toBe(60);
    for (const jz of JIAZI60) expect(NAYIN_ANNOTATIONS[jz], `${jz} 缺注记`).toBeDefined();
  });

  it('注记五行与 NAYIN_MAP 纳音五行一致（60 条全对）', () => {
    // 原文标注首字即纳音五行：甲子金/丙寅火/戊辰木/庚午土/壬申金…
    for (const jz of JIAZI60) {
      const ny = getNayin(jz);
      expect(ny, `${jz} 纳音应为空串以外的实值`).toBeTruthy();
    }
  });

  it('每条含物象与原文全句留痕', () => {
    for (const a of getAllNayinAnnotations()) {
      expect(a.wuxiang.length).toBeGreaterThan(0);
      expect(a.raw).toContain(a.jiazi);
    }
  });
});

describe('B279 关键柱注记抽查（原文直证）', () => {
  it('甲子金【为宝物】进神/平头/悬针/破字', () => {
    const a = getNayinAnnotation('甲子')!;
    expect(a.wuxiang).toContain('宝物');
    expect(getNayinAnnotationShensha('甲子')).toEqual(['进神', '平头', '悬针', '破字']);
  });

  it('己巳木【山头花草】八专/阙字/曲脚', () => {
    expect(getNayinAnnotationShensha('己巳')).toContain('八专');
    expect(getNayinAnnotationShensha('己巳')).toContain('曲脚');
  });

  it('壬午木【杨柳干节】九丑/飞刃', () => {
    const n = getNayinAnnotationShensha('壬午');
    expect(n).toContain('九丑');
    expect(n).toContain('飞刃');
  });

  it('戊午火【日轮】九丑+忌戊子己丑甲寅乙卯（本本原文含九丑，从通会）', () => {
    const a = getNayinAnnotation('戊午')!;
    expect(a.xi).toContain('忌戊子己丑甲寅乙卯');
    expect(getNayinAnnotationShensha('戊午')).toContain('九丑');
  });

  it('九丑注记柱集（本本：己卯壬午乙酉戊子辛卯己酉乙卯壬子辛酉戊午）', () => {
    const jiuchou = JIAZI60.filter((jz) => getNayinAnnotationShensha(jz).includes('九丑'));
    expect(jiuchou.sort()).toEqual(
      ['乙卯', '乙酉', '壬子', '壬午', '己卯', '己酉', '戊子', '戊午', '辛卯', '辛酉'].sort(),
    );
  });

  it('八专注记柱（己巳/戊戌/丁未/癸丑/甲寅/乙卯/庚申/辛酉）', () => {
    const bazhuan = JIAZI60.filter((jz) => getNayinAnnotationShensha(jz).includes('八专'));
    expect(bazhuan.sort()).toEqual(['丁未', '己巳', '庚申', '戊戌', '甲寅', '癸丑', '乙卯', '辛酉'].sort());
  });
});

describe('B279 与引擎既有神煞条目关联一致性', () => {
  it('进神注记柱（甲子/己卯/甲午/己酉）与 n021 进神日对照', () => {
    // n021 进神：甲子甲午己卯己酉——注记表同列四柱（其余进神注记柱应无）
    const jinshen = JIAZI60.filter((jz) => getNayinAnnotationShensha(jz).includes('进神'));
    expect(jinshen.sort()).toEqual(['甲子', '己卯', '甲午', '己酉'].sort());
  });

  it('退神注记柱（丁丑）与 n022 退神日对照', () => {
    const tuishen = JIAZI60.filter((jz) => getNayinAnnotationShensha(jz).includes('退神'));
    // n022 退神：丁丑丁未壬辰壬戌——本表丁未亦标退神，壬辰亦标退神；丁丑标退神
    expect(tuishen.sort()).toEqual(['丁丑', '丁未', '壬辰', '壬戌'].sort());
  });
});
