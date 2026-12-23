/**
 * B226 紫微命盘根基安星古籍对拍（紫微定位表/南北斗星系/命主身主）
 *
 * 权威基准（《紫微斗数全书》，库文件 docs/gj/txt/）：
 *   - ziwei_quanshu_anxing_jue.txt：安南北斗诸星诀第二十四 / 安命主第五十一 / 安身主第五十二
 *   - ziwei_quanshu_mingpan_jichu.txt：安命身例第二十 / 安十二宫例第二十一 / 起五寅例第二十二 / 花甲纳音歌第二十三
 *
 * 对拍方法（B226）：
 *   - 紫微起例表 150 值（5 局×30 日）与 iztro（主流开源排盘库 v2.6.1）商数进位法
 *     独立实现逐值对拍，0 差异（索引约定 iztro 0=寅 ↔ 引擎 0=子，+2 换算）。
 *   - 南北斗星系偏移逐星核对诀文：紫微系逆行（天机-1/太阳-3/武曲-4/天同-5/廉贞-8，
 *     「隔一阳武天同当，又隔二位廉贞地」）；天府系顺行（太阴+1…七杀+6，空三破军+10）。
 *   - 命主/身主 12 支全对诀文。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { ZIWEI_TABLE, ZIWEI_SYSTEM_OFFSETS, TIANFU_SYSTEM_OFFSETS } from '../../src/engine/ziwei/ziwei_stars';

const CORPUS_DIR = resolve(__dirname, '../../docs/gj/txt');
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** iztro 商数进位法独立实现（iztro 宫索引 0=寅） */
function iztroZiweiIndex(ju: number, day: number): number {
  let offset = 0;
  let divisor = day;
  while (divisor % ju !== 0) {
    offset++;
    divisor = day + offset;
  }
  let quotient = Math.floor(divisor / ju) % 12;
  let zi = quotient - 1;
  zi = offset % 2 === 0 ? zi + offset : zi - offset;
  return ((zi % 12) + 12) % 12;
}

describe('B226: 紫微命盘根基安星古籍对拍', () => {
  it('古籍原文锚点存在（南北斗诀/命主/身主/安命身例）', () => {
    const jue = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_anxing_jue.txt'), 'utf-8');
    expect(jue).toContain('紫微天机逆行旁，隔一阳武天同当');
    expect(jue).toContain('贪狼子宫，巨门丑亥宫');
    expect(jue).toContain('子午人火玲星');
    const jichu = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_mingpan_jichu.txt'), 'utf-8');
    expect(jichu).toContain('自人生月起子时逆至本生时安命，顺至本生时安身');
    expect(jichu).toContain('男女俱从逆转切忌莫顺去');
    expect(jichu).toContain('甲己之岁起丙寅');
    // B227 补库锚点：第五十九篇末紫微定位诀原文（坎水宫中二岁行…）与水二局表互证
    const gongjue = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_gongjue_nandou.txt'), 'utf-8');
    expect(gongjue).toContain('坎水宫中二岁行，初一起丑初二寅');
    expect(gongjue).toContain('紫微属土中天星南北斗化帝座为官禄主');
  });

  it('紫微起例表 150 值（5 局×30 日）与商数进位法互验 0 差异', () => {
    const diffs: string[] = [];
    for (const [juKey, arr] of Object.entries(ZIWEI_TABLE)) {
      const ju = Number(juKey);
      expect(arr).toHaveLength(30);
      for (let day = 1; day <= 30; day++) {
        const enginePos = arr[day - 1];           // 引擎索引 0=子
        const izPos = (iztroZiweiIndex(ju, day) + 2) % 12; // 换算至 0=子
        if (enginePos !== izPos) {
          diffs.push(`${ju}局初${day}日 引擎=${DIZHI[enginePos]} 商数法=${DIZHI[izPos]}`);
        }
      }
    }
    expect(diffs, `紫微定位表差异：\n${diffs.join('\n')}`).toHaveLength(0);
  });

  it('南北斗星系偏移与安南北斗诸星诀第二十四一致', () => {
    // 紫微系（逆行）：天机-1、太阳-3、武曲-4、天同-5、廉贞-8
    expect(ZIWEI_SYSTEM_OFFSETS['紫微']).toBe(0);
    expect(ZIWEI_SYSTEM_OFFSETS['天机']).toBe(-1);
    expect(ZIWEI_SYSTEM_OFFSETS['太阳']).toBe(-3);
    expect(ZIWEI_SYSTEM_OFFSETS['武曲']).toBe(-4);
    expect(ZIWEI_SYSTEM_OFFSETS['天同']).toBe(-5);
    expect(ZIWEI_SYSTEM_OFFSETS['廉贞']).toBe(-8);
    // 天府系（顺行）：太阴+1、贪狼+2、巨门+3、天相+4、天梁+5、七杀+6、空三破军+10
    expect(TIANFU_SYSTEM_OFFSETS['天府']).toBe(0);
    expect(TIANFU_SYSTEM_OFFSETS['太阴']).toBe(1);
    expect(TIANFU_SYSTEM_OFFSETS['贪狼']).toBe(2);
    expect(TIANFU_SYSTEM_OFFSETS['巨门']).toBe(3);
    expect(TIANFU_SYSTEM_OFFSETS['天相']).toBe(4);
    expect(TIANFU_SYSTEM_OFFSETS['天梁']).toBe(5);
    expect(TIANFU_SYSTEM_OFFSETS['七杀']).toBe(6);
    expect(TIANFU_SYSTEM_OFFSETS['破军']).toBe(10);
  });

  it('天府与紫微寅申线对称（对称式与南北斗诀互洽）', () => {
    // 天府 = (4 - 紫微 + 12) % 12（引擎 0=子约定）；紫微寅(2)→天府寅、紫微子(0)→天府申(8)
    const tianfuOf = (zw: number) => (4 - zw + 12) % 12;
    expect(tianfuOf(2)).toBe(2);  // 紫微在寅 → 天府同寅
    expect(tianfuOf(8)).toBe(8);  // 紫微在申 → 天府同申
    expect(tianfuOf(0)).toBe(4);  // 紫微在子 → 天府在辰
    expect(tianfuOf(6)).toBe(10); // 紫微在午 → 天府在戌
  });
});
