/**
 * B3147 — 紫微岁前星登记残余语证复核收口（B2656 诚实登记确证，只读锁）
 *
 * 复核方法（本轮）：全紫微语料四源逐字扫描——
 * ① ziwei_doushu_quanshu.txt（古文岛全书 7570 行）：晦气/贯索/天狗/蜚廉/破碎/华盖/咸池/
 *    龙德/劫煞/灾煞/指背/月煞/亡神 全部 ABSENT；吊客仅 L7059「丧门木，吊客火」五行句；
 *    天狗@103887 为伏兵段上下文（非岁前天狗逐星句）。
 * ② ziwei_quanshu_wikisource.txt：晦气/贯索/天狗/息神/劫煞 ABSENT；吊客@17888 仅安位诀；
 *    「安十二宫太岁杀禄诀」（博士力士青龙…）为博士系安位诀（B2662 已装）。
 * ③ ziwei_quanshu_anxing_jue.txt：有「安流年岁前诸星诀」六句韵文（太岁一年一替换，岁前
 *    首先是晦气，丧门贯索及官符，小耗大耗龙德继，白虎天德连吊客，病符居后须当记）——
 *    纯安位顺序诀无逐星吉凶断；已由 ziwei_misc_stars.ts L310+ziwei_transit.ts L598 双面引证，
 *    SUIQIAN_STARS 全 12 星落表。
 * ④ zw_douzhu_daozang.txt：贯索@6747=天库（十二宫歌系）、天狗@32676=计都异名——他体系同名
 *    非岁前十二神，不得挪用。
 * 结论：B2656 诚实登记（晦气/贯索/天狗/吊客无逐字吉凶句，不入格不臆造）语证面确证维持。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const QUANSHU = join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt');
const ANXING = join(__dirname, '../../docs/gj/txt/ziwei_quanshu_anxing_jue.txt');
const DAYUN = join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts');
const MISC = join(__dirname, '../../src/engine/ziwei/ziwei_misc_stars.ts');

describe('b3147 suiqian registration corroboration lock', () => {
  it('锁1: 安位诀语料锚+装机双面引证（SUIQIAN_STARS 全 12）', () => {
    const ax = readFileSync(ANXING, 'utf-8');
    expect(ax).toContain('岁前首先是晦气');
    expect(ax).toContain('白虎天德连吊客');
    const misc = readFileSync(MISC, 'utf-8');
    expect(misc).toContain('"岁建", "晦气", "丧门", "贯索", "官符", "小耗"');
    expect(misc).toContain('太岁一年一替换');
    expect(readFileSync(DAYUN, 'utf-8')).toContain('import { SUIQIAN_STARS } from "./ziwei_misc_stars.ts"');
  });

  it('锁2: 四星逐字吉凶句主语料确证 ABSENT（登记前提复核）', () => {
    const q = readFileSync(QUANSHU, 'utf-8');
    for (const k of ['晦气', '贯索', '天狗']) expect(q.includes(k)).toBe(false);
    // 吊客仅五行句（L7059）无逐星吉凶断
    expect(q).toContain('丧门木，吊客火');
    expect(q).not.toContain('吊客主');
    expect(q).not.toContain('吊客入');
  });

  it('锁3: B2656 诚实登记文本锚（不入格不臆造）', () => {
    const d = readFileSync(DAYUN, 'utf-8');
    expect(d).toContain('诚实登记：晦气/贯索/天狗/吊客赋文段无逐字吉凶句（吊客仅 L7059 五行句），不入格不臆造。');
    // 装机面存量：白虎/病符/官符/丧门/大耗/小耗 六星已实装引动
    expect(d).toContain('流年小耗入本命命宫，主钱财小耗须防破财');
  });
});
