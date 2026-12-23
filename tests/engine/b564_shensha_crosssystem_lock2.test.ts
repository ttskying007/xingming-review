/**
 * B564 守门：跨系神煞锚一致性锁（B558 矩阵扩展面）。
 *
 * 锁定四组跨系全等（漂移即红）：
 * ① 十干禄位：bazi.shensha_calc.lu（禄神）≡ ziwei.LUCUN_TABLE ≡ qizheng.LU_POSITION
 *    （甲寅乙卯丙巳丁午戊巳己午庚申辛酉壬亥癸子，三系共源《十干禄》）
 * ② 羊刃/擎羊：bazi.yangren（阳干禄前一位+阴干进一位派）≡ ziwei.QINGYANG_TABLE
 *    （紫微擎羊禄前一位通例与本派阴干进一位恰全等——癸子→丑两边一致）
 * ③ 陀罗 = 禄后一位（ziwei.TUOLUO_TABLE 派生不变量）
 * ④ 天马/驿马：bazi.yima（申子辰→寅…）≡ ziwei.TIANMA_TABLE
 * 有据分野登记（非矛盾，不统一）：qizheng 变曜「天马=驿马宫天元禄主」（果老化曜体系，
 * 非安星表）；八字羊刃阴干存「无刃派」（本引擎取进一位派，与紫微擎羊通例恰合）。
 */
import { describe, it, expect } from "vitest";
import { GAN_MAP, SANHE_TABLE } from "../../src/engine/bazi/shensha_calc";
import { LUCUN_TABLE, QINGYANG_TABLE, TUOLUO_TABLE, TIANMA_TABLE } from "../../src/engine/ziwei/ziwei_stars";
import { LU_POSITION } from "../../src/engine/qizheng/qizheng_yaozhai";

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
const ZHI_SEQ = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const idx = (z: string) => ZHI_SEQ.indexOf(z);

describe("B564 跨系神煞锚一致性锁（禄/羊/陀/马）", () => {
  it("① 十干禄位三系全等", () => {
    for (const g of GANS) {
      const bazi = GAN_MAP.lu[g][0];
      const zw = ZHI_SEQ[LUCUN_TABLE[g]];
      const qz = LU_POSITION[g];
      expect(bazi).toBe(zw);
      expect(qz).toBe(zw);
    }
    expect(LU_POSITION["甲"]).toBe("寅");
    expect(LU_POSITION["癸"]).toBe("子");
  });

  it("② 羊刃（bazi）≡ 擎羊（ziwei）十干全等", () => {
    for (const g of GANS) {
      expect(GAN_MAP.yangren[g][0]).toBe(ZHI_SEQ[QINGYANG_TABLE[g]]);
    }
  });

  it("③ 陀罗 = 禄后一位（禄前一位擎羊对称，派生不变量）", () => {
    for (const g of GANS) {
      const lu = LUCUN_TABLE[g];
      expect(QINGYANG_TABLE[g]).toBe((lu + 1) % 12);
      expect(TUOLUO_TABLE[g]).toBe((lu + 11) % 12);
    }
  });

  it("④ 天马（ziwei）≡ 驿马（bazi）四三合局全等", () => {
    // bazi yima 以三合局首支为键：申→寅、寅→申、巳→亥、亥→巳
    const baziYima = SANHE_TABLE.yima;
    expect(baziYima["申"]).toBe(ZHI_SEQ[TIANMA_TABLE[0]]); // 申子辰→寅
    expect(baziYima["巳"]).toBe(ZHI_SEQ[TIANMA_TABLE[1]]); // 巳酉丑→亥
    expect(baziYima["寅"]).toBe(ZHI_SEQ[TIANMA_TABLE[2]]); // 寅午戌→申
    expect(baziYima["亥"]).toBe(ZHI_SEQ[TIANMA_TABLE[3]]); // 亥卯未→巳
  });
});
