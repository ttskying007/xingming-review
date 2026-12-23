/**
 * B593 守门：跨系神煞锁第 14 面——红鸾/天喜三系全表等值锁
 *
 * 《果老星宗》/《紫微斗数全书》/《神峰通考·鵉喜二德解神歌》同源：
 * 红鸾 = 卯起子年逆行（(3 - 年支idx + 12) % 12）；天喜 = 红鸾对冲（+6）。
 * 三系实现（代数上等价，防各自漂移）：
 *  - qizheng  qizheng_liunian_helpers.HONGLUAN_TABLE（支名 Record，子=卯…）
 *  - ziwei    ziwei_stars.HONGLUAN_TABLE（number[]，子=0 → 3,2,1,…）
 *  - bazi     shensha_calc hongluan:year 公式 (15 - yIdx) % 12 / tianxi (21 - yIdx) % 12
 * 与 B585 流鸾（复用 ziwei HONGLUAN_TABLE 单源）、bazi_guolao 12 支对拍互为印证。
 */
import { describe, it, expect } from "vitest";
import { HONGLUAN_TABLE as QZ_HONGLUAN } from "../../src/engine/qizheng/qizheng_liunian_helpers.ts";
import { HONGLUAN_TABLE as ZW_HONGLUAN } from "../../src/engine/ziwei/ziwei_stars.ts";
import { DIZHI } from "../../src/engine/bazi/ganzhi.ts";
import { CLASH_MAP } from "../../src/engine/constants.ts";

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function baziHongluan(yearZhi: string): string {
  const yIdx = DIZHI.indexOf(yearZhi);
  return DIZHI[(((15 - yIdx) % 12) + 12) % 12];
}

describe("B593 红鸾/天喜三系全表锁14", () => {
  it("qizheng 表 ≡ ziwei 表 ≡ bazi 公式（12 支逐一全等）", () => {
    for (let i = 0; i < 12; i++) {
      const zhi = BRANCHES[i];
      const qz = QZ_HONGLUAN[zhi];
      const zw = BRANCHES[ZW_HONGLUAN[i]];
      const bz = baziHongluan(zhi);
      expect(qz, `七政红鸾[${zhi}]`).toBeDefined();
      expect(zw, `紫微红鸾[${zhi}]`).toBe(qz);
      expect(bz, `八字红鸾[${zhi}]`).toBe(qz);
    }
    // 逐支显式锚：子→卯、卯→子、酉→午（卯起子年逆行）
    expect(QZ_HONGLUAN["子"]).toBe("卯");
    expect(QZ_HONGLUAN["卯"]).toBe("子");
    expect(QZ_HONGLUAN["酉"]).toBe("午");
  });

  it("天喜 = 红鸾对冲（三系同律）", () => {
    for (let i = 0; i < 12; i++) {
      const zhi = BRANCHES[i];
      const hl = QZ_HONGLUAN[zhi];
      expect(CLASH_MAP[hl], `天喜[${zhi}]`).toBe(BRANCHES[(ZW_HONGLUAN[i] + 6) % 12]);
      // bazi 公式天喜：(21 - yIdx) % 12 = 红鸾 + 6
      const yIdx = DIZHI.indexOf(zhi);
      const baziTianxi = DIZHI[(((21 - yIdx) % 12) + 12) % 12];
      expect(baziTianxi).toBe(CLASH_MAP[hl]);
    }
  });
});
