/**
 * B397 宿表血缘审计——MODERN_ECLIPTIC / CHINESE_EQUATORIAL 重造对拍
 *
 * 背景（B397 审计结论）：两表原为 developer 手填近似值（git 溯源 6bae326 无出处
 * checkpoint，头注「岁差校准」「赤经投影」无实据），跨度值仅为 CLASSICAL_LIMIT
 * 微扰（±0.1-0.7，觜宿 +1.8/+1.9 与真实失次矛盾）→ 红线 4 证伪。
 *
 * B397 重造数据源（真实天文数据）：
 *   ① 距星名单：维基百科《二十八宿中西星名对照表》各宿第一星
 *      （关键修正：危宿一=宝瓶座α，非飞马座α）；
 *   ② 坐标：SIMBAD sim-id ICRS J2000 逐星解析（28/28 全过）；
 *   ③ MODERN_ECLIPTIC = 距星 J2000 黄经累计弧（自算 Spica λ=203.8414 与
 *      Laskar 1986 发布值 203.841 互证）；
 *   ④ CHINESE_EQUATORIAL = 距星 J2000 赤经累计弧（Spica α=201.29825）。
 *
 * 交叉验证：《元史·天文志·周天列宿度》「至元所测」古度×(360/365.25) 与
 *   CE 表跨度多数宿差 <1°（角宿差 0.000），赤道本质实证（1281 vs J2000
 *   差 719 年岁差+郭守敬测量误差）。
 *
 * 觜参失次（B397 判定，古籍已知现象）：觜宿距星 λ Ori 的 J2000 赤经
 *   83.7845 已大于参宿距星 δ Ori 83.0017（黄经 83.7068 > 82.3621）——距星
 *   退入参宿段内（赤经 0.7828°/黄经 1.3447°），元代觜 0.05 古度为该现象的
 *   中间状态。重造表觜宿宽 0 占位，毕宿截断至参宿距星，查表不返回觜宿。
 *
 * 查表口径（developer 操作化注记）：消费链仅有黄经，CE 查表用 J2000 黄赤
 *   交角 on-ecliptic 变换近似行星赤经（行星 |β|<5°，误差 <1°）；锚取 Spica
 *   真赤经 201.29825（宿界=过距星时圈），on-ecliptic 变换与星 β 的口径差
 *   已在 mansion_config.ts 赤道框架锚头注诚实登记。
 */
import { describe, it, expect } from "vitest";
import {
  MANSION_CONFIG,
  MANSION_FRAME_ANCHOR_J2000,
  EQUATORIAL_ANCHOR_RA_J2000,
  eclipticToRightAscension,
  getMansionFrameOffset,
  type MansionDetail,
} from "../../src/engine/mansion_config";
import { getMansionNameAt } from "../../src/engine/qizheng/qizheng_miao_table";
import { locatePalaceAndMansion } from "../../src/engine/processor_natal";

const J2000_JD = 2451545.0;
const ME = MANSION_CONFIG.MODERN_ECLIPTIC;
const CE = MANSION_CONFIG.CHINESE_EQUATORIAL;
const SHOUSHI = MANSION_CONFIG.SHOUSHI;

const byName = (table: MansionDetail[]) => Object.fromEntries(table.map((m) => [m.name, m]));

describe("B397 表值对拍：SIMBAD J2000 真值锚", () => {
  it("MODERN_ECLIPTIC 表值与距星 J2000 黄经累计弧一致", () => {
    const m = byName(ME);
    // 角宿距星=0（累计弧约定）；关键宿跨度（SIMBAD 实测，4 位小数）
    expect(m["角"].spanArc).toBeCloseTo(10.6524, 4);
    expect(m["亢"].spanArc).toBeCloseTo(10.589, 4);
    expect(m["氐"].spanArc).toBeCloseTo(17.8572, 4);
    expect(m["斗"].spanArc).toBeCloseTo(23.866, 4);
    expect(m["井"].spanArc).toBeCloseTo(30.4265, 4);
    expect(m["轸"].spanArc).toBeCloseTo(13.1155, 4);
    // 毕宿截断至参宿距星：221.9645 + 16.5564 = 238.5209 = 觜/参起点
    expect(m["毕"].startArc).toBeCloseTo(221.9645, 4);
    expect(m["毕"].startArc + m["毕"].spanArc).toBeCloseTo(m["觜"].startArc, 6);
    // 末宿闭合 360
    expect(m["轸"].startArc + m["轸"].spanArc).toBeCloseTo(360, 6);
  });

  it("CHINESE_EQUATORIAL 表值与距星 J2000 赤经累计弧一致", () => {
    const m = byName(CE);
    expect(m["角"].spanArc).toBeCloseTo(11.9257, 4);
    expect(m["氐"].spanArc).toBeCloseTo(16.9933, 4);
    expect(m["心"].spanArc).toBeCloseTo(7.6705, 4);
    expect(m["井"].spanArc).toBeCloseTo(32.1588, 4);
    expect(m["鬼"].spanArc).toBeCloseTo(1.5152, 4);
    expect(m["轸"].spanArc).toBeCloseTo(17.3467, 4);
    // 觜/参同起点（觜宽 0），毕截断至参距星
    expect(m["觜"].startArc).toBeCloseTo(241.7035, 4);
    expect(m["参"].startArc).toBeCloseTo(241.7035, 4);
    expect(m["毕"].startArc + m["毕"].spanArc).toBeCloseTo(m["参"].startArc, 6);
    expect(m["轸"].startArc + m["轸"].spanArc).toBeCloseTo(360, 6);
  });

  it("黄赤交角变换：Spica 黄经↔赤经自洽 + 至点恒等", () => {
    // Spica λ=203.841 的 on-ecliptic 赤经变换值（注：与星真赤经 201.29825 差
    // 0.7715°，为 Spica β=−2.05° 未入变换的口径差，见头注）
    expect(eclipticToRightAscension(MANSION_FRAME_ANCHOR_J2000)).toBeCloseTo(202.06972, 4);
    expect(eclipticToRightAscension(0)).toBeCloseTo(0, 6);
    expect(eclipticToRightAscension(90)).toBeCloseTo(90, 6);
    expect(eclipticToRightAscension(180)).toBeCloseTo(180, 6);
    expect(eclipticToRightAscension(270)).toBeCloseTo(270, 6);
    expect(EQUATORIAL_ANCHOR_RA_J2000).toBeCloseTo(201.29825, 5);
  });
});

describe("B397 觜参失次语义", () => {
  it("觜宿宽 0 占位，任一黄经查表不返回觜宿（ME/CE）", () => {
    for (const school of ["MODERN_ECLIPTIC", "CHINESE_EQUATORIAL"] as const) {
      for (let lon = 0; lon < 360; lon += 0.25) {
        expect(getMansionNameAt(lon, school, J2000_JD), `${school} @${lon}`).not.toBe("觜");
      }
    }
  });

  it("觜宿距星 λ Ori（黄经 83.7068）落参宿段——失次实测语义", () => {
    // J2000 历元：λ Ori λ=83.7068，黄道口径 arc=(83.7068−203.841+360)%360=239.87
    // 落 ME 参段 [238.5208, 251.4605)；CE on-ecliptic 变换 arc≈241.81 落参段
    // [241.7034, 254.4419)（margin 0.1°，口径差已登记）
    expect(getMansionNameAt(83.7068, "MODERN_ECLIPTIC", J2000_JD)).toBe("参");
    expect(getMansionNameAt(83.7068, "CHINESE_EQUATORIAL", J2000_JD)).toBe("参");
  });
});

describe("B397 CE 赤经分流查表", () => {
  it("Spica 黄经 203.841 → CE 角宿（on-ecliptic 口径宿内 0.77°）", () => {
    expect(getMansionNameAt(203.841, "CHINESE_EQUATORIAL", J2000_JD)).toBe("角");
    const loc = locatePalaceAndMansion(203.841, CE, J2000_JD);
    expect(loc.mansionName).toBe("角");
    expect(loc.mansionDegreeIn宿).toBeGreaterThan(0.5);
    expect(loc.mansionDegreeIn宿).toBeLessThan(1.0);
  });

  it("分流样本：272→箕 / 100→井 / 25→奎（CE 与 CL 跨派一致）", () => {
    // 这三样本跨 ME/CL/CE 同宿——岁差移位后三派自洽
    for (const [lon, expected] of [[272, "箕"], [100, "井"], [25, "奎"]] as const) {
      expect(getMansionNameAt(lon, "CHINESE_EQUATORIAL", J2000_JD), `CE ${lon}`).toBe(expected);
      expect(getMansionNameAt(lon, "MODERN_ECLIPTIC", J2000_JD), `ME ${lon}`).toBe(expected);
      expect(getMansionNameAt(lon), `CL ${lon}`).toBe(expected);
    }
  });

  it("jd 缺省与 J2000 显式等价（CE 分流不破坏 B396 帧一致性规则）", () => {
    for (const lon of [0, 50, 120, 203.841, 300]) {
      expect(getMansionNameAt(lon, "CHINESE_EQUATORIAL")).toBe(
        getMansionNameAt(lon, "CHINESE_EQUATORIAL", J2000_JD),
      );
    }
  });

  it("行运历元入参：jd 2100 端点岁差移位在 CE 生效", () => {
    // K(2100)≈205.238；λ=4 CE 域 J2000 arc≈162.9→壁段，2100 arc≈164.3→室段
    // （跨壁/室界 165.3145 附近，边界 margin ≥0.3°，样本仅验证 jd 入参生效）
    const jd2100 = J2000_JD + 100 * 365.25;
    expect(getMansionNameAt(4, "CHINESE_EQUATORIAL", J2000_JD)).toBe("壁");
    expect(getMansionNameAt(4, "CHINESE_EQUATORIAL", jd2100)).toBe("室");
    expect(getMansionFrameOffset(jd2100)).toBeCloseTo(203.841 + 0.0139694 * 100, 4);
  });
});

describe("B397 至元交叉验证（赤道本质实证）", () => {
  it("CE 跨度 vs 《元史·至元所测》古度×(360/365.25)：全宿差 <2.6°", () => {
    // 至元所测（SHOUSHI 表，郭守敬 1281）；容差 2.6 覆盖壁宿最大差 2.516
    // （719 年岁差非均匀推进+郭守敬测量误差），其余宿 <2.1
    const ce = byName(CE);
    for (const s of SHOUSHI) {
      const yuan = s.spanArc * (360 / 365.25);
      expect(Math.abs(ce[s.name].spanArc - yuan), `宿 ${s.name}`).toBeLessThan(2.6);
    }
  });

  it("SHOUSTI 表不动回归：总和 365.25、觜 0.05 古度", () => {
    const sum = SHOUSHI.reduce((acc, m) => acc + m.spanArc, 0);
    expect(sum).toBeCloseTo(365.25, 6);
    expect(byName(SHOUSHI)["觜"].spanArc).toBeCloseTo(0.05, 6);
  });
});
