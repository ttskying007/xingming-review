/**
 * B1303 永久测试：命海卷三蘭臺妙选段对拍 + 四格补录
 *
 * 对拍：命海卷三蘭臺段具名格 13 处 vs MIAOXUAN_GEJU——9 处既有（马化龙驹/
 * 剑气冲牛斗/灵槎入天河/兔入月宫/藏珠于渊海/蚌珠照月/金马嘶风/昆山片玉/
 * 月生沧海/源远流清/猛虎哨风 系）+ 4 缺（蛇化青龙入天池/麟逢凤沼/水绕花堤/
 * 驾海长虹）→ 本批按妙选正文起例补录。
 * 锁：①四格注册+结构完备 ②起例关键句保真 ③命海卷三转引互证注记在位
 * ④对拍清单完整性（13/13 落位）。
 */
import { describe, it, expect } from 'vitest';
import {
  MIAOXUAN_GEJU,
  getMiaoxuanGeju,
} from '../../src/engine/bazi/bazi_miaoxuan_geju';

const B1303_NAMES = ['蛇化青龙入天池', '麟逢凤沼', '水绕花堤', '驾海长虹'];

describe('B1303 命海卷三蘭臺段四格补录', () => {
  it('四格注册且结构完备', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131) // B2454 诚实核对真值；B3205 补收四批 131;
    for (const name of B1303_NAMES) {
      const g = getMiaoxuanGeju(name);
      expect(g, `缺格 ${name}`).not.toBeNull();
      expect(g!.couplet.length).toBeGreaterThan(5);
      expect(g!.condition.length).toBeGreaterThan(20);
      expect(g!.miaoxuanRaw.length).toBeGreaterThan(20);
      expect(g!.inputDeps.length).toBeGreaterThan(0);
    }
    // 无重名
    const names = MIAOXUAN_GEJU.map((g) => g.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('起例关键句保真（妙选正文直录）', () => {
    expect(getMiaoxuanGeju('蛇化青龙入天池')!.condition).toContain('巳人得辰');
    expect(getMiaoxuanGeju('蛇化青龙入天池')!.condition).toContain('丙午丁未');
    expect(getMiaoxuanGeju('麟逢凤沼')!.condition).toContain('辰命得酉');
    expect(getMiaoxuanGeju('水绕花堤')!.condition).toContain('两木在内');
    expect(getMiaoxuanGeju('驾海长虹')!.condition).toContain('丁生人得辛亥');
  });

  it('命海卷三转引互证注记在位', () => {
    for (const name of B1303_NAMES) {
      const vn = getMiaoxuanGeju(name)!.variantNotes ?? '';
      expect(vn, `${name} 应有命海卷三互证注记`).toContain('命海卷三');
    }
    // OCR 讹字照录登记（丙未=丙午丁未脱字）
    expect(getMiaoxuanGeju('蛇化青龙入天池')!.variantNotes).toContain('丙未');
  });

  it('对拍清单：命海卷三蘭臺段具名格 13/13 落位', () => {
    // 命海卷三蘭臺段具名格 → 库内对应格名（含转写，B281 已登记转写注记）
    const LANTAI_MAP: Record<string, string> = {
      马化龙驹: '马化龙驹',
      剑气冲牛斗: '剑气冲牛斗',
      灵槎入天河: '灵槎入天河',
      兔入月宫: '兔入月宫',
      麟逢凤沼: '麟逢凤沼',
      蛇化青龙入天池: '蛇化青龙入天池',
      水绕花堤: '水绕花堤',
      藏珠于渊海: '藏珠于渊海',
      蚌珠照月: '蚌珠照月',
      金马嘶风: '金马嘶风',
      昆山片玉: '昆山片玉',
      驾海长虹: '驾海长虹',
      月生沧海: '月生沧海',
    };
    expect(Object.keys(LANTAI_MAP).length).toBe(13);
    for (const [lan, lib] of Object.entries(LANTAI_MAP)) {
      expect(getMiaoxuanGeju(lib), `蘭臺格 ${lan} → 库内 ${lib} 缺`).not.toBeNull();
    }
  });
});
