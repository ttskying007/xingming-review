/**
 * B583 守门：流曜组接入 calcTransit 接线锁（B582 消零消费）
 * TransitResult.liunianLiuYao：流禄/羊/陀（B116）+ 流昌/曲/魁/钺（B582），
 * 全随流年干变化；断言多干锚点直推一致性（表格单源 → transit 输出）。
 */
import { describe, it, expect } from "vitest";
import { calcTransit } from "../../src/engine/ziwei/ziwei_transit";
import { calcLiuLiuYangTuo } from "../../src/engine/ziwei/ziwei_liuliuyangtuo";
import { calcLiuChangQu, calcLiuLuanXi } from "../../src/engine/ziwei/ziwei_liuchangqu";
import { HONGLUAN_TABLE, TIANMA_TABLE } from "../../src/engine/ziwei/ziwei_stars";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";

const chart = calculateZiweiChart({
  lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
  yearGan: "庚", yearZhi: "午", gender: "male",
} as any);

const baseParams = {
  liunianGan: "甲",
  liunianZhi: "子",
  lunarMonth: 5,
  lunarDay: 15,
  hour: 10,
} as any;

describe("B583 流曜组 calcTransit 接线锁", () => {
  it("① 甲年流曜锚点：禄寅/羊卯/陀丑/昌巳/曲酉/魁丑/钺未", () => {
    const r = calcTransit(chart, baseParams, 40);
    expect(r.liunianLiuYao).toEqual({
      liuLu: 2, liuYang: 3, liuTuo: 1,
      liuChang: 5, liuQu: 9, liuKui: 1, liuYue: 7,
      liuLuan: 3, liuXi: 9, liuMa: 2,
    });
  });

  it("② 流年干联动：辛年流曜切换（禄酉/羊戌/陀申/昌子/曲寅/魁寅/钺午）", () => {
    const r = calcTransit(chart, { ...baseParams, liunianGan: "辛" } as any, 40);
    expect(r.liunianLiuYao.liuLu).toBe(9);
    expect(r.liunianLiuYao.liuChang).toBe(0);
    expect(r.liunianLiuYao.liuKui).toBe(2);
    expect(r.liunianLiuYao.liuYue).toBe(6);
  });

  it("③ 单源不变式：transit 输出 ≡ 直调表格模块（随机三干）", () => {
    for (const gan of ["丙", "壬", "癸"]) {
      const r = calcTransit(chart, { ...baseParams, liunianGan: gan } as any, 40);
      const yy = calcLiuLiuYangTuo(gan);
      const cq = calcLiuChangQu(gan);
      expect(r.liunianLiuYao.liuLu).toBe(yy.liuLu);
      expect(r.liunianLiuYao.liuYang).toBe(yy.liuYang);
      expect(r.liunianLiuYao.liuTuo).toBe(yy.liuTuo);
      expect(r.liunianLiuYao.liuChang).toBe(cq.liuChang);
      expect(r.liunianLiuYao.liuQu).toBe(cq.liuQu);
      expect(r.liunianLiuYao.liuKui).toBe(cq.liuKui);
      expect(r.liunianLiuYao.liuYue).toBe(cq.liuYue);
    }
  });
});

// ═══ B585 追加：流鸾/流喜/流马三曜接线（iztro horoscopeStar 同律）═══
describe("B585 流鸾流喜流马接线锁", () => {
  it("① 甲子年流鸾卯/流喜酉/流马寅（子年红鸾卯、喜对宫、申子辰马在寅）", () => {
    const r = calcTransit(chart, baseParams, 40);
    expect(r.liunianLiuYao.liuLuan).toBe(3);
    expect(r.liunianLiuYao.liuXi).toBe(9);
    expect(r.liunianLiuYao.liuMa).toBe(2);
  });

  it("② 单源不变式：流鸾 ≡ HONGLUAN_TABLE[流年支]、流马 ≡ TIANMA_TABLE[流年支%4]", () => {
    const zh = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    for (const zhi of ['丑', '午', '酉']) {
      const params = { ...baseParams, liunianZhi: zhi } as any;
      const r = calcTransit(chart, params, 40);
      const zhiIdx = zh.indexOf(zhi);
      expect(r.liunianLiuYao.liuLuan).toBe(HONGLUAN_TABLE[zhiIdx]);
      expect(r.liunianLiuYao.liuXi).toBe((HONGLUAN_TABLE[zhiIdx] + 6) % 12);
      expect(r.liunianLiuYao.liuMa).toBe(TIANMA_TABLE[((zhiIdx % 4) + 4) % 4]);
    }
  });
});
