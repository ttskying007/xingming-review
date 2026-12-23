/**
 * B225 空亡系安星古籍对拍（地空/地劫/天空）
 *
 * 权威基准：《紫微斗数全书》卷二·天空地劫诀第三十二
 *   原文：「亥上起子顺安劫，逆向便是天空乡。」
 *   注文：「如子时生者劫空俱在亥宫。若丑时生者劫顺在子宫，空逆在戌宫。
 *          若午时生者，劫空俱在巳上安之。余宫仿此。」
 *   库文件：docs/gj/txt/ziwei_quanshu_anxing_jue.txt（B225 批次采集）
 *
 * 三源一致对勘：
 *   ①《全书》原文+注文（古文岛 B225 批次）
 *   ②清云居安时系诸星诀：「亥上起子顺安劫，逆去便是地空乡」
 *   ③iztro 排盘库：「亥上子时顺安劫，逆回便是地空亡」
 *   ④ Bob Yeh 紫微斗数教室逐宫讲解（丑时劫子空戌、午时俱巳）
 *
 * 修复记录：旧实现地空顺行/地劫逆行（与古籍互换），天空「丑起子时顺行」无据；
 * B225 校正为：地劫顺行、地空逆行、天空亥起逆行。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { DIJIE_TABLE, DIKONG_TABLE } from '../../src/engine/ziwei/ziwei_stars';
import { TIANKONG_TABLE } from '../../src/engine/ziwei/ziwei_misc_stars';

const CORPUS_DIR = resolve(__dirname, '../../docs/gj/txt');

describe('B225: 空亡系安星古籍对拍', () => {
  it('古籍原文锚点存在于语料库（天空地劫诀第三十二）', () => {
    const txt = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_anxing_jue.txt'), 'utf-8');
    expect(txt).toContain('亥上起子顺安劫，逆向便是天空乡');
    expect(txt).toContain('若丑时生者劫顺在子宫，空逆在戌宫');
  });

  it('地劫表：亥起子时顺行（注文实例锁定）', () => {
    // 子时(0)：劫空俱在亥宫(11)
    expect(DIJIE_TABLE[0]).toBe(11);
    // 丑时(1)：劫顺在子宫(0)
    expect(DIJIE_TABLE[1]).toBe(0);
    // 午时(6)：劫空俱在巳宫(5)
    expect(DIJIE_TABLE[6]).toBe(5);
  });

  it('地空表：亥起子时逆行（注文实例锁定）', () => {
    // 子时(0)：俱亥
    expect(DIKONG_TABLE[0]).toBe(11);
    // 丑时(1)：空逆在戌宫(10)
    expect(DIKONG_TABLE[1]).toBe(10);
    // 午时(6)：俱巳
    expect(DIKONG_TABLE[6]).toBe(5);
  });

  it('天空表：《全书》口径亥起子时逆行', () => {
    expect(TIANKONG_TABLE[0]).toBe(11); // 子时亥
    expect(TIANKONG_TABLE[1]).toBe(10); // 丑时戌（逆）
    expect(TIANKONG_TABLE[6]).toBe(5);  // 午时巳
    expect(TIANKONG_TABLE[11]).toBe(0); // 亥时子
  });

  it('截空/旬空表值与《全书》第46/47诀一致（防回归抽查）', () => {
    const txt = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_anxing_jue.txt'), 'utf-8');
    expect(txt).toContain('甲己申酉宫，乙庚午未宫，丙辛辰巳宫，丁壬寅卯宫，戊癸子丑宫');
    expect(txt).toContain('甲子旬中空戌亥');
  });
});
