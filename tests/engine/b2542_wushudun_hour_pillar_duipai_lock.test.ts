import { describe, it, expect } from "vitest";
import { getHourGanzhi } from "../../src/engine/ziwei/ziwei_transit";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

/**
 * B2542 五鼠遁时柱双实现独立对拍锁（A 方向·批算准确性）
 *
 * 语证锚：五鼠遁诀（通行《渊海子平·论起夜子时》口径）——
 *   「甲己还加甲，乙庚丙作初，丙辛从戊起，丁壬庚子居，戊癸何方发，壬子是真途」
 *
 * 引擎内两处实现：
 *   ①bazi_engine.calculateHourPillarByClock：startHourStemIdx = (2×日干序) mod 10
 *   ②ziwei_transit.getHourGanzhi：wushuDunStart 查表（甲己0/乙庚2/丙辛4/丁壬6/戊癸8）
 * 二者数学等价（(2g) mod 10：甲0己5→0；乙1庚6→2；丙2辛7→4；丁3壬8→6；戊4癸9→8）。
 *
 * 本锁用锁内独立参考公式（(2g%10)+时支序）对 10 日干×12 时辰全网格对拍，
 * 另以 calculateBazi 端到端锚定 3 例（含 23 点夜子时换日界）。
 */

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";

// 独立参考：五鼠遁时干 = (2×日干序 + 时支序) mod 10（夜子时归本日，引擎 transit 口径）
function refHourGan(dayGan: string, hourIdx: number): string {
  const g = GAN.indexOf(dayGan);
  return GAN[(2 * g + hourIdx) % 10];
}

describe("B2542 五鼠遁时柱双实现对拍", () => {
  it("锁1 双实现等价：10 日干×12 时辰 120 格全对拍（getHourGanzhi vs 独立参考）", () => {
    for (let g = 0; g < 10; g++) {
      for (let h = 0; h < 12; h++) {
        const out = getHourGanzhi(GAN[g], h);
        expect(out.gan, `${GAN[g]}日${ZHI[h]}时`).toBe(refHourGan(GAN[g], h));
        expect(out.zhi, `${GAN[g]}日${ZHI[h]}时`).toBe(ZHI[h]);
      }
    }
  });

  it("锁2 口诀锚：五组起手时干（甲己甲子/乙庚丙子/丙辛戊子/丁壬庚子/戊癸壬子）", () => {
    const anchors: Array<[string, string]> = [
      ["甲", "甲"], ["己", "甲"], ["乙", "丙"], ["庚", "丙"],
      ["丙", "戊"], ["辛", "戊"], ["丁", "庚"], ["壬", "庚"],
      ["戊", "壬"], ["癸", "壬"],
    ];
    for (const [dg, startGan] of anchors) {
      expect(getHourGanzhi(dg, 0).gan, `${dg}日子时`).toBe(startGan);
    }
  });

  it("锁3 calculateBazi 端到端时柱锚 ×4（非DST冬季日期；晚子时段换日 + 早子时属次日子时）", () => {
    // 用非 DST 日期（1990-12-15 冬季，避开 1986-1991 夏令时窗口）
    const c1 = calculateBazi("1990-12-15 06:30", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect(c1.hour.ganzhi).toBe(refHourGan(c1.day.gan, 3) + "卯");
    const c2 = calculateBazi("1984-12-10 10:00", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect(c2.hour.ganzhi).toBe(refHourGan(c2.day.gan, 5) + "巳"); // 10:00=巳时
    // 晚子时段（23:30，无真太阳时回落）：日柱=次日（getGanzhiDayIndex hour>=23 换日派，审计 L69 在案）
    const c3 = calculateBazi("1990-12-15 23:30", 116.4, 39.9, "Asia/Shanghai", "男", false);
    const di = (g: string, z: string) => {
      const G60: string[] = [];
      for (let i = 0; i < 60; i++) G60.push(GAN[i % 10] + ZHI[i % 12]);
      return G60.indexOf(g + z);
    };
    expect(di(c3.day.gan, c3.day.zhi), "23:30 日柱=次日（换日派）").toBe((di(c1.day.gan, c1.day.zhi) + 1) % 60);
    // 时柱：23:30 属子时（hourIdx 0），时干=次日日干起五鼠遁
    expect(c3.hour.ganzhi, "23:30 时柱=次日干起子时").toBe(refHourGan(c3.day.gan, 0) + "子");
    // 早子时（00:30）：日柱=当日（0:30 未换日），时干=当日干起五鼠遁
    const c4 = calculateBazi("1990-12-16 00:30", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect(c4.hour.ganzhi).toBe(refHourGan(c4.day.gan, 0) + "子");
  });
});
