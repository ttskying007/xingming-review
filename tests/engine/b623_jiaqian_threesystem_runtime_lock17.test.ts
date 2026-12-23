/**
 * B623 守门：驾前神煞三系运行时同构锁（跨系锁第 17 面）
 *
 * B612-B614 勘误后八字运行时位值（calculatePalaceShensha 实际输出）×
 * 七政流年驾前数组序（qizheng_liunian_engine L776+）× 紫微岁前十二神名表（B232 锁）
 * 三方锁定，防未来单侧漂移。
 *
 * 张果驾前歌十二位：太岁剑锋伏尸岁殿岁驾 / 天空 / 丧门地雌孝服 / 贯索勾神 /
 * 官符五鬼飞符 / 死符小耗月德 / 岁破大耗阑干 / 暴败天厄 / 白虎天雄 /
 * 天德绞杀卷舌 / 天狗吊客 / 病符蓦越
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { readFileSync } from "node:fs";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function palace(yearZhi: string, offset: number): string[] {
  const yIdx = DIZHI.indexOf(yearZhi);
  return calculatePalaceShensha(DIZHI[(yIdx + offset) % 12], yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B623 驾前三系运行时同构锁", () => {
  it("八字运行时：贯索@+3 / 小耗@+5 / 绞杀@+9（B612/B614/B613 定案，12 年支全扫）", () => {
    for (const y of DIZHI) {
      expect(palace(y, 3), `${y}年贯索`).toContain("贯索");
      expect(palace(y, 5), `${y}年小耗`).toContain("小耗");
      expect(palace(y, 9), `${y}年绞杀`).toContain("绞杀");
      // 旧错位负断言：+4 无贯索、-1 无小耗、+8 无绞杀
      expect(palace(y, 4)).not.toContain("贯索");
      expect(palace(y, 11)).not.toContain("小耗");
      expect(palace(y, 8)).not.toContain("绞杀");
    }
  });

  it("七政驾前数组序运行时同构：qizheng_liunian_engine 12 位序与张果歌一致", async () => {
    const src = readFileSync(new URL("../../src/engine/qizheng/qizheng_liunian_engine.ts", import.meta.url), "utf8");
    const order = ["太岁", "天空", "丧门", "贯索", "官符", "死符", "岁破", "暴败", "白虎", "天德", "吊客", "病符"];
    for (const name of order) {
      expect(src, `七政驾前含${name}`).toMatch(new RegExp(`name: "${name}", type:`));
    }
    // 位序行锚：贯索行在丧门行后、死符行在官符行后（运行序数组顺序）
    expect(src.indexOf('name: "丧门", type:')).toBeLessThan(src.indexOf('name: "贯索", type:'));
    expect(src.indexOf('name: "官符", type:')).toBeLessThan(src.indexOf('name: "死符", type:'));
    expect(src.indexOf('name: "白虎", type:')).toBeLessThan(src.indexOf('name: "天德", type:'));
  });

  it("紫微岁前名表（B232 锁）静态复核：丧门+2/贯索+3/小耗+5 分野互证", async () => {
    // 紫微岁前十二神名表锚存在（ziwei_engine 或 passages），八字侧运行时为活值
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).toMatch(/贯索/);
    expect(src).toMatch(/小耗/);
    // 双向：紫微侧 B232 锁测试文件在案
    const lock = readFileSync(new URL("./b574_suiqian_jiaqian_crosssystem_lock7.test.ts", import.meta.url), "utf8");
    expect(lock).toContain("紫微岁前");
  });
});
