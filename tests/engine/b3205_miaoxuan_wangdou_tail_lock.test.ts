import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  getMiaoxuanGeju,
  matchMiaoxuanGeju,
  MIAOXUAN_COUPLETS,
} from '../../src/engine/bazi/bazi_miaoxuan_geju';

/**
 * B3205 锁：兰台妙选补收四格（三奇逢德/拔茅连茹/月白风清/寒谷回春）
 * 源起：望斗经尾段 @7600-17522（minghai_quanbian_juan3_wangdou_lantai.txt）对拍
 * ——尾段=兰台妙选下篇格局域转采（「蘭臺玅選。上篇中篇下篇」标记在案），OCR 严重破损，
 * 以妙选正字语料（lantai_miaoxuan.txt）为准补装；望斗 OCR 破损文本不引（D5/G6 口径）。
 * 异香满路（判据「天干贵人/不相凌犯」两处未定义）、棣萼芬芳/三台驿马/会同帝阙
 * （判据模糊）登记不装；绿绕红围/墨池泉涌/龙居沧海/云凝薄露留 B3206。
 */

describe('B3205 兰台妙选补收四格锁', () => {
  it('四格条目在库+语证直录妙选原文', () => {
    const geju = ['三奇逢德', '拔茅连茹', '月白风清', '寒谷回春'].map((n) => getMiaoxuanGeju(n));
    for (const g of geju) expect(g).not.toBeNull();
    expect(geju[0]!.miaoxuanRaw).toContain('如乙丙丁生于正月，甲戊庚生于十二月，壬癸辛生于六月者是也');
    expect(geju[1]!.miaoxuanRaw).toContain('如甲年丙月戊日庚时，中连乙丁己');
    expect(geju[2]!.miaoxuanRaw).toContain('人命生居秋，而见己未与巳巽');
    expect(geju[3]!.miaoxuanRaw).toContain('而忽得寅卯辰三春之令，乃为寒谷回春之象');
  });

  it('couplet 全表包含四格纲句（完整性）', () => {
    expect(MIAOXUAN_COUPLETS).toContain('位入三槐，必是三奇逢德');
    expect(MIAOXUAN_COUPLETS).toContain('拔茅连茹兮，愈坚愈固');
    expect(MIAOXUAN_COUPLETS).toContain('月白风清');
    expect(MIAOXUAN_COUPLETS).toContain('寒谷回春，而锦鞍绣勒');
  });

  it('三奇逢德：乙丙丁寅月触达；非起例月不触', () => {
    const hit = matchMiaoxuanGeju(['乙丑', '丙寅', '丁卯', '庚午'], '寅');
    expect(hit.map((h) => h.name)).toContain('三奇逢德');
    // 三奇全透但月令非寅/丑/未起例月→不触
    const miss = matchMiaoxuanGeju(['乙丑', '丙寅', '丁卯', '庚午'], '卯');
    expect(miss.map((h) => h.name)).not.toContain('三奇逢德');
  });

  it('拔茅连茹：干甲丙戊庚虚一夹一触达（兼支子寅辰午同构）', () => {
    const hit = matchMiaoxuanGeju(['甲子', '丙寅', '戊辰', '庚午'], '卯');
    expect(hit.map((h) => h.name)).toContain('拔茅连茹');
    // 干不递进（甲→戊 +4）且支不递进（子→戌 -2）→不触
    const miss = matchMiaoxuanGeju(['甲子', '戊戌', '丙午', '壬申'], '卯');
    expect(miss.map((h) => h.name)).not.toContain('拔茅连茹');
  });

  it('月白风清：秋月+己未+巳触达；非秋月不触', () => {
    const hit = matchMiaoxuanGeju(['己未', '癸酉', '丁巳', '甲子'], '酉');
    expect(hit.map((h) => h.name)).toContain('月白风清');
    const miss = matchMiaoxuanGeju(['己未', '丁卯', '丁巳', '甲子'], '卯');
    expect(miss.map((h) => h.name)).not.toContain('月白风清');
  });

  it('寒谷回春：年纳音木+冬月+日时得寅卯辰触达；非冬月不触', () => {
    const hit = matchMiaoxuanGeju(['壬子', '壬子', '癸卯', '丙辰'], '子');
    expect(hit.map((h) => h.name)).toContain('寒谷回春');
    const miss = matchMiaoxuanGeju(['壬子', '甲辰', '癸卯', '丙辰'], '辰');
    expect(miss.map((h) => h.name)).not.toContain('寒谷回春');
  });

  it('登记不装锚：异香满路等四格未入匹配器（源码负断言）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_miaoxuan_geju.ts'), 'utf-8');
    expect(src).not.toContain("name: '异香满路'");
    // 原「留 B3206」四格已在 B3206 实装（宽化）；仍登记不装域不含 push
    expect(src).not.toContain("push('异香满路'");
    expect(src).not.toContain("push('棣萼芬芳'");
    expect(src).not.toContain("push('三台驿马'");
    expect(src).not.toContain("push('会同帝阙'");
  });

  it('妙选正字语料含四格语证（锁语料锚）', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/lantai_miaoxuan.txt'), 'utf-8');
    expect(corpus).toContain('位入三槐，必是三奇逢德');
    expect(corpus).toContain('拔茅连茹兮，愈坚愈固');
    expect(corpus).toContain('月白风清');
    expect(corpus).toContain('寒谷回春');
  });
});
