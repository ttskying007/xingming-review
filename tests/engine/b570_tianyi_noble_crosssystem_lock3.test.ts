/**
 * B570 守门：跨系神煞锁第三面——天乙贵人三系全等（B558/B564 延续）。
 *
 * ① 八字 shensha_calc.GAN_MAP.tianyi ≡ 七政 qizheng_liunian_helpers.getTianyiNobles
 *    ≡ 紫微 ziwei_stars.KUIYUE_QUANSHU（天魁天钺=贵人两支，palace idx 子0…亥11）。
 *    口诀：甲戊庚牛羊、乙己鼠猴乡、丙丁猪鸡位、壬癸兔蛇藏、六辛逢马虎。
 * ② 登记分野（禁误统一）：
 *    - 紫微 quancheng 派（庚辛逢虎马）与 fanxu 派（阳贵阴贵序）保留为门派分野；
 *    - 七政文昌（果老卷二：辛戌特例）≠ 八字文昌（辛子），B310 校勘已登记。
 */
import { describe, it, expect } from "vitest";
import { GAN_MAP } from "../../src/engine/bazi/shensha_calc";
import { getTianyiNobles } from "../../src/engine/qizheng/qizheng_liunian_helpers";
import { getKuiyueTables, KUIYUE_QUANSHU } from "../../src/engine/ziwei/ziwei_stars";
import { getWenchangBranch } from "../../src/engine/qizheng/qizheng_liunian_helpers";

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const PALACE_DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const normalize = (arr: string[]) => [...arr].sort().join("");

describe("B570 跨系天乙贵人全等锁", () => {
  it("① 八字 tianyi ≡ 七政 getTianyiNobles（十干集合全等）", () => {
    for (const g of GANS) {
      const bazi = normalize(GAN_MAP.tianyi[g] ?? []);
      const qz = normalize(getTianyiNobles(g));
      expect(bazi, `八字天乙[${g}]`).not.toBe("");
      expect(qz, `七政天乙[${g}]`).not.toBe("");
      expect(qz).toBe(bazi);
    }
  });

  it("② 紫微全书派魁钺 ≡ 八字天乙集合（kui+yue 并集=贵人两支）", () => {
    const { kui, yue } = getKuiyueTables("quanshu");
    for (const g of GANS) {
      const kuiYue = normalize([PALACE_DIZHI[kui[g]], PALACE_DIZHI[yue[g]]]);
      const bazi = normalize(GAN_MAP.tianyi[g] ?? []);
      expect(kuiYue, `紫微魁钺[${g}]`).toBe(bazi);
    }
  });

  it("③ 门派分野在位：quancheng 庚入虎马（≠八字丑未）、fanxu 辛壬对调——禁误统一", () => {
    expect(KUIYUE_QUANSHU.kui["庚"]).toBe(1); // 全书派庚→丑（与八字一致）
    expect(getKuiyueTables("quancheng").kui["庚"]).toBe(2); // 全集派庚→寅（分野）
    expect(getKuiyueTables("fanxu").kui["辛"]).toBe(6); // 反序派辛→午（分野）
  });

  it("④ 文昌分野在位：七政果老辛戌特例 ≠ 八字辛子（B310 校勘锁）", () => {
    expect(getWenchangBranch("辛")).toBe("戌");
    expect(getWenchangBranch("甲")).toBe("巳"); // 甲生丙在巳（果老明文）
  });
});
