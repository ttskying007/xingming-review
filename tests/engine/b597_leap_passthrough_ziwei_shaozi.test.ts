/**
 * B597 守门：主链闰月标志（isLeap）透传——紫微安星 + 邵子人命数
 *
 * 真 bug（口径丢失类）：processor._lunarDate 类型注解 {year,month,day} 丢弃
 * solarToLunar 的 isLeap 字段，紫微 runner 未传 isLeapMonth、邵子 runner/engine
 * 亦未透传——闰月生人主链全链按非闰月安星/查表：
 *  - 紫微：adjustLeapMonth split 策略（闰月下半月归下月）不可达；探针实锤
 *    2020 闰四月廿四（2020-06-15）主链命宫=巳(5)，正确=午(6)；
 *  - 邵子：附表6 闰月行（SZ_MONTH_GUA_LEAP，交付包 shaizi.js v2）不可达；
 *    附表7 声音字母「闰月=双月」（v2 变更第3条）未实现——闰三月（奇数序）
 *    错按单月表查。
 */
import { describe, it, expect } from "vitest";
import { runZiwei } from "../../src/engine/runners/ziwei_runner.ts";
import { calculateRenmingShu } from "../../src/engine/shaozi/shaozi_engine.ts";
import { getSoundChar } from "../../src/engine/shaozi/shaozi_sound_table.ts";

describe("B597 主链闰月透传", () => {
  it("紫微：闰四月廿四（2020-06-15）isLeap 透传 → split 策略归五月，命宫=午(6)", () => {
    const birthDate = new Date(2020, 5, 15, 12); // 2020-06-15 = 庚子年闰四月廿四
    const lunarDate = { year: 2020, month: 4, day: 24, isLeap: true };
    const r = runZiwei(birthDate, undefined, {} as never, "male", lunarDate);
    expect(r.ziweiChart).toBeTruthy();
    // split 策略下半月归五月：月宫午(6)，钟面 12 时=午时(idx6) → 命宫 6−6=子(0)
    expect(r.ziweiChart!.mingGong).toBe(0);
    // 同日不标闰（旧行为）归四月：月宫巳(5) → 命宫 5−6=亥(11)，确保断言可判别
    const rNoLeap = runZiwei(birthDate, undefined, {} as never, "male", { year: 2020, month: 4, day: 24 });
    expect(rNoLeap.ziweiChart!.mingGong).toBe(11);
  });

  it("邵子：闰四月人命数走附表6 闰月行（复），异于四月（震）", () => {
    const leap = calculateRenmingShu(4, 14, 0, true);
    const normal = calculateRenmingShu(4, 14, 0, false);
    expect(leap).not.toBe(normal); // 闰四=复 ≠ 四=震 → 卦数不同
  });

  it("附表7 声音：闰月一律按双月表（闰三月=双月口径，交付包 v2 第3条）", () => {
    // 闰三月（序3奇）应与双月（偶）表一致，而非单月表
    expect(getSoundChar(3, 14, 0, true)).toBe(getSoundChar(4, 14, 0));
    expect(getSoundChar(3, 14, 0, true)).not.toBe(getSoundChar(3, 14, 0, false));
    // 非闰月行为不变
    expect(getSoundChar(3, 14, 0)).toBe(getSoundChar(3, 14, 0, false));
  });
});
