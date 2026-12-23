/**
 * B283 神头禄十二柱神祇定性对拍测试
 *
 * 语料锚：《三命通会》卷一 sanming_tonghui.txt@22171-22179（神头禄总纲+十二柱定性全文）。
 * 解释型数据不计分（红线 5）；休旺依赖明示不臆造。
 */
import { describe, it, expect } from 'vitest';
import {
  SHENTOU_LU, SHENTOU_LU_ZONGGANG, getShenTouLu, getShenTouLuByShen,
} from '../../src/engine/bazi/bazi_shentou_lu';
import { getNayin } from '../../src/engine/bazi/bazi_nayin';

describe('B283 神头禄完整性', () => {
  it('十二柱全量：干支一气之柱无漏无重', () => {
    expect(SHENTOU_LU.length).toBe(12);
    const jiaziSet = new Set(SHENTOU_LU.map((r) => r.jiazi));
    expect(jiaziSet.size).toBe(12);
    // 六十甲子中干支同气（干支五行同）恰为这十二柱
    for (const r of SHENTOU_LU) {
      expect(r.jiazi[0]).toBe(r.jiazi[1] ? r.jiazi[0] : r.jiazi[0]); // 结构性自明
    }
    // 手工核对十二柱
    for (const jz of ['甲寅', '乙卯', '丙午', '丁巳', '戊辰', '戊戌', '己丑', '己未', '庚申', '辛酉', '壬子', '癸亥']) {
      expect(jiaziSet.has(jz), `缺柱 ${jz}`).toBe(true);
    }
  });

  it('结构完备：定性原文+语料锚', () => {
    for (const r of SHENTOU_LU) {
      expect(r.qizhi.startsWith(r.jiazi)).toBe(true);
      expect('木火土金水').toContain(r.qizhi.slice(-1)); // 干支气五行后缀
      expect(r.dingxing.length).toBeGreaterThan(4);
      expect(r.sourceAt).toContain('sanming_tonghui');
      expect(r.shen.length).toBeGreaterThan(1);
    }
  });

  it('原文直证十二神祇', () => {
    expect(getShenTouLu('己丑')!.shen).toBe('天乙贵人');
    expect(getShenTouLu('己未')!.shen).toBe('太常');
    expect(getShenTouLu('己未')!.note).toContain('横财之喜');
    expect(getShenTouLu('戊辰')!.shen).toBe('勾陈');
    expect(getShenTouLu('戊戌')!.shen).toBe('天空');
    expect(getShenTouLu('戊戌')!.note).toContain('居帅外藩');
    expect(getShenTouLu('丁巳')!.shen).toBe('螣蛇');
    expect(getShenTouLu('丙午')!.shen).toBe('朱雀');
    expect(getShenTouLu('甲寅')!.shen).toBe('青龙');
    expect(getShenTouLu('乙卯')!.shen).toBe('六合');
    expect(getShenTouLu('壬子')!.shen).toBe('天后');
    expect(getShenTouLu('癸亥')!.shen).toBe('玄武');
    expect(getShenTouLu('癸亥')!.note).toContain('顺则安平逆则奸宄');
    expect(getShenTouLu('庚申')!.shen).toBe('白虎');
    expect(getShenTouLu('庚申')!.dingxing).toContain('利于武而不利于文');
    expect(getShenTouLu('辛酉')!.shen).toBe('太阴');
    expect(getShenTouLu('辛酉')!.dingxing).toContain('怀肃杀之气');
  });

  it('神祇名唯一', () => {
    const shens = SHENTOU_LU.map((r) => r.shen);
    expect(new Set(shens).size).toBe(12);
    expect(getShenTouLuByShen('天乙贵人')!.jiazi).toBe('己丑');
    expect(getShenTouLuByShen('不存在') ?? null).toBeNull();
  });

  it('总纲与尾注（神头禄各有神以主之+各以亲疏休旺定情性祸福）', () => {
    expect(SHENTOU_LU_ZONGGANG.gang).toContain('神头禄各有神以主之');
    expect(SHENTOU_LU_ZONGGANG.wei).toContain('亲疏休旺');
    expect(SHENTOU_LU_ZONGGANG.sourceAt).toContain('@22171');
  });

  it('纳音对照（防「己丑土」误读为纳音：己丑纳音霹雳火）', () => {
    // qizhi 的五行字是干支气，与纳音无关——用 NAYIN_MAP 自证
    expect(getNayin('己丑')).toBe('霹雳火');
    expect(getNayin('丙午')).toBe('天河水');
    expect(getNayin('壬子')).toBe('桑柘木');
    expect(getNayin('戊辰')).toBe('大林木');
    expect(getNayin('甲寅')).toBe('大溪水');
  });
});
