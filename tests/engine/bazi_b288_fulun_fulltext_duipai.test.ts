/**
 * B288 纳音精论附论五则全文升级对拍测试
 *
 * 语料锚：《三命通会》卷一三十纳音论（sanming_tonghui.txt @17758 起）：
 * B280 落表时 NAYIN_FULUN_NOTES 五则 raw 用省略号压缩，不满足原文直录标准；
 * 本批以语料原文全文替换（异体字徳/絶/旣/尅照录不校改），并加 members 索引
 * 与 getFulunNotesByJiazi 查询。第六则十二柱定性全文已由 B283 深化于
 * bazi_shentou_lu.ts，此处维持摘要。
 */
import { describe, it, expect } from 'vitest';
import { NAYIN_FULUN_NOTES, getFulunNotesByJiazi } from '../../src/engine/bazi/bazi_nayin_jinglun';

describe('B288 附论五则全文直录对拍', () => {
  it('六则结构：五则含 members 全文，第六则保留摘要', () => {
    expect(NAYIN_FULUN_NOTES.length).toBe(6);
    for (const n of NAYIN_FULUN_NOTES.slice(0, 5)) {
      expect(n.members, `${n.topic} 应有 members`).toBeTruthy();
      expect(n.members!.length).toBeGreaterThan(1);
      expect(n.raw.length, `${n.topic} 应为全文`).toBeGreaterThan(70);
      expect(n.raw).not.toContain('……');
    }
    // 第六则（B283 已深化，此处摘要含省略号）
    const sixth = NAYIN_FULUN_NOTES[5];
    expect(sixth.topic).toContain('十二纳音神祇');
    expect(sixth.raw).toContain('……');
    expect(sixth.members!.length).toBe(12);
  });

  it('则一 丙戌库气五柱同义：全文关键句直证+五柱 members', () => {
    const t = NAYIN_FULUN_NOTES[0];
    expect(t.members).toEqual(['丙戌', '己未', '庚辰', '戊辰', '丁丑']);
    // 原文直证（通会 @20760 起）
    expect(t.raw).toContain('丙戌之土为福隆厚火钟于此故也');
    expect(t.raw).toContain('己未火也未中有墓木');
    expect(t.raw).toContain('以上有鬼所伤不为害气成故也');
    expect(t.raw).toContain('李虚中云丙戌尤异以戌又为土之本位而尤旺盛');
  });

  it('则二 乙巳戊午盛炎之火：秋冬作德吉春夏作刑凶全文', () => {
    const t = NAYIN_FULUN_NOTES[1];
    expect(t.raw).toContain('乙巳戊午乃盛炎之火秋冬作徳吉春夏作刑凶');
    expect(t.raw).toContain('乙巳临官之火上有一木生之其气盛矣');
    expect(t.raw).toContain('戊午自旺之火若生秋冬为温燠之气为济物之徳');
    expect(t.raw).toContain('生仲夏为暴戾刻忍凶夭之流也');
  });

  it('则三 水火死绝清明：返照回光/湛然清彻全文', () => {
    const t = NAYIN_FULUN_NOTES[2];
    expect(t.members).toEqual(['乙卯', '癸巳', '丁酉', '乙亥']);
    expect(t.raw).toContain('乙卯癸巳丁酉乙亥水火虽死絶却清明而妙佳');
    expect(t.raw).toContain('火死絶而内明外晦返照回光');
    expect(t.raw).toContain('水死絶而湛然清彻可烛须眉');
    expect(t.raw).toContain('李虚中云四位水火虽死絶却清明而妙佳观天乙贵人自可见矣');
  });

  it('则四 壬寅庚申忠顺：五音君臣+生处反受制/死处得生全文', () => {
    const t = NAYIN_FULUN_NOTES[3];
    expect(t.raw).toContain('壬寅之金事君不逆庚申之木为臣不强');
    expect(t.raw).toContain('宫土者君也商金者臣也角木者民也');
    expect(t.raw).toContain('常用四清宫以杀商角');
    expect(t.raw).toContain('自紫微鸾台凤阁以上官切忌金木生旺之命');
    // 生处反受制（庚申木乙巳火…）与死处得生（…若得之者长寿）全段
    expect(t.raw).toContain('土生申而不生于庚申水生申而不生于戊申');
    expect(t.raw).toContain('盖生处而反受制故也得之者夭寿');
    expect(t.raw).toContain('盖死处得生也若得之者长寿');
  });

  it('则五 戊子丙午既济：神龙/天河+李虚中二气兼得全文', () => {
    const t = NAYIN_FULUN_NOTES[4];
    expect(t.members).toEqual(['戊子', '丙午']);
    expect(t.raw).toContain('戊子支干旺于北方乃水之位纳音属火乃水中之火非神龙不能有之');
    expect(t.raw).toContain('丙午支干旺于南方乃火之位纳音属水乃火中之水非天河不能有之');
    expect(t.raw).toContain('无不贵盖火中出水水中藏火水火旣济精神运动必灵异于人矣');
    expect(t.raw).toContain('丙午天上之水银汉有之即十二辰之天后');
    expect(t.raw).toContain('戊子水中之火神龙有之即六气之君火');
    expect(t.raw).toContain('二气兼得尤妙絶');
  });

  it('getFulunNotesByJiazi：按柱反查', () => {
    // 丙戌 → 则一；庚申 → 则四+则六；丙午 → 则五+则六；甲子 → 无
    expect(getFulunNotesByJiazi('丙戌').map((n) => n.topic)).toEqual(['丙戌库气五柱同义']);
    expect(getFulunNotesByJiazi('庚申').map((n) => n.topic)).toEqual(['壬寅庚申忠顺', '十二纳音神祇定性']);
    expect(getFulunNotesByJiazi('丙午').map((n) => n.topic)).toEqual(['戊子丙午既济', '十二纳音神祇定性']);
    expect(getFulunNotesByJiazi('甲子')).toEqual([]);
  });

  it('异体字照录（徳/絶/旣）不校改为今字', () => {
    const all = NAYIN_FULUN_NOTES.map((n) => n.raw).join('');
    expect(all).toContain('作徳吉');   // 德→徳
    expect(all).toContain('死絶');    // 绝→絶
    expect(all).toContain('旣济');    // 既→旣
  });
});
