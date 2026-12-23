/**
 * B3021 锁：通会 L696-714 区段对拍定谳（论三奇后半+论天月德+论太极贵段）
 *
 * 语料锚（docs/gj/sanming_tonghui.html 剥标签行号）：
 * - L696 论三奇后半：带天乙/天月德/六仪/三合/官符劫煞/空亡生旺/元辰咸池=组合语义
 *   （B3016 n017/n039/n040 注记承载，不立条）。
 * - L698-708 论天月德段全对拍：天德 j003/月德 j004/德合 j005/j006/月空 j030/月厌 x037/
 *   月煞 x027/岁干德 j026/天赦 j007/天喜神 j077（B3020）/旌德 j074/旌钺 j075/
 *   诛戮 x148/三公 x147——全在库无缺口。
 * - L710-714 论太极贵段：太极 j002 全✓；文昌 j008 主口径=巳午申酉申酉亥子寅卯十干全；
 *   L711 异文系（甲人蛇口乙猪头…=甲巳乙亥丙戌丁辰戊申己午庚寅辛未壬卯癸丑）判据不同
 *   →诚实注记不覆盖；文星贵/天印贵=B1752 十干全（bazi_wengui_xing.ts）；文誉贵残缺维持。
 */
import { describe, it, expect } from 'vitest';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';
import { GAN_MAP } from '../../src/engine/bazi/shensha_calc';
import { WENXING_GUI, TIANYIN_GUI } from '../../src/engine/bazi/bazi_wengui_xing';

const ids = SHENSHA_LIB.map((x) => x.id);

describe('B3021 论天月德段 L698-708 全对拍（十四神全在库）', () => {
  const anchors: Array<[string, string]> = [
    ['j003', '天德'], ['j004', '月德'], ['j005', '天德合'], ['j006', '月德合'],
    ['j030', '月空'], ['x037', '月厌'], ['x027', '月煞'], ['j026', '岁德'],
    ['j007', '天赦'], ['j077', '天喜神'], ['j074', '旌德煞'], ['j075', '旌钺煞'],
    ['x148', '旌钺煞（诛戮式）'], ['x147', '三公煞'],
  ];
  it('十四神 id+name 全在库', () => {
    for (const [id, name] of anchors) {
      const e = SHENSHA_LIB.find((x) => x.id === id);
      expect(e, id).toBeDefined();
      expect(e!.name).toBe(name);
    }
  });
  it('月空判据与 L700 一致（寅午戌壬/亥卯未庚/申子辰丙/巳酉丑甲）', () => {
    const e = SHENSHA_LIB.find((x) => x.id === 'j030')!;
    expect(e.meaning).toContain('寅午戌月壬');
    expect(e.meaning).toContain('申子辰月丙');
  });
});

describe('B3021 论太极贵段 L710-714 对拍', () => {
  it('j008 文昌主口径十干全（库口径：甲巳乙午丙申丁酉戊申己酉庚亥辛子壬寅癸卯）', () => {
    expect(Object.keys(GAN_MAP.wenchang).length).toBe(10);
    expect(GAN_MAP.wenchang['甲']).toEqual(['巳']);
    expect(GAN_MAP.wenchang['癸']).toEqual(['卯']);
  });
  it('L711 异文系注记已落 j008（不覆盖主口径）', () => {
    const e = SHENSHA_LIB.find((x) => x.id === 'j008')!;
    expect(e.meaning).toContain('甲人蛇口');
    expect(e.meaning).toContain('异文');
  });
  it('B1752 文星贵/天印贵十干全且与 L713/L714 词面一致', () => {
    expect(Object.keys(WENXING_GUI).length).toBe(10);
    expect(WENXING_GUI['甲']).toBe('午'); // 甲马
    expect(WENXING_GUI['癸']).toBe('卯'); // 癸游
    expect(Object.keys(TIANYIN_GUI).length).toBe(10);
    expect(TIANYIN_GUI['己']).toBe('未'); // 羊宫
    expect(TIANYIN_GUI['壬']).toBe('辰'); // 壬龙
  });
  it('文誉贵残缺维持登记（不臆造）', () => {
    const b1752 = SHENSHA_LIB.map((x) => x.id);
    expect(b1752).not.toContain('j078'); // 未为文誉贵立条
  });
});
