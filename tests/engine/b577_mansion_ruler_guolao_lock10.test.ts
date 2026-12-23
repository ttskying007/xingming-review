/**
 * B577 守门：跨系锁第十面——二十八宿度主 ≡ 果老《度数所属》歌
 * （mansion_config.CLASSICAL_LIMIT 行序/五行/动物/主星四元组全锁）。
 *
 * 权威原文（docs/gj/txt/zhangguo_xingzong.txt L37-42《度数所属》歌）：
 *   「角木蛟十二，亢金龙九度，氐土貉十六，房日兔五属，心月狐十八（断句：
 *    尾火虎、箕水豹九兮廿四——果老原文断句残乱，宿序行属以四七循环律为纲），
 *    斗木獬、牛金牛、女土蝠、虚日鼠、危月燕、室火猪、壁水俞，
 *    奎木狼、娄金狗、胃土雉、昴日鸡、毕月乌、觜火猴、参水猿，
 *    井木犴、鬼金羊、柳土獐、星日马、张月鹿、翼火蛇、轸水蚓。」
 *
 * 结构律：木金土日月火水 七行循环 × 4 = 28 宿。
 * 分野登记：度主（宿五行）与宫主（B576 宫分所属）为双主体系（果老 L1095
 * 「宫主度主二宿……则有两主也」），禁混同。
 * 跨度审计不在此面（startArc 锚定见 b395/b396）。
 */
import { describe, it, expect } from "vitest";
import { MANSION_CONFIG } from "../../src/engine/mansion_config";

const ELEMENT_CYCLE = ["木", "金", "土", "日", "月", "火", "水"] as const;
const RULER_OF: Record<string, string> = {
  木: "木星", 金: "金星", 土: "土星", 日: "太阳", 月: "太阴", 火: "火星", 水: "水星",
};

describe("B577 二十八宿度主锁", () => {
  const mansions = MANSION_CONFIG.CLASSICAL_LIMIT;

  it("① 28 宿名序 ≡ 果老《度数所属》歌（角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸）", () => {
    const NAMES = "角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸".split("");
    expect(mansions).toHaveLength(28);
    mansions.forEach((m, i) => expect(m.name, `宿#${i}`).toBe(NAMES[i]));
  });

  it("② 四七循环律：element[i] ≡ 木金土日月火水[i%7]，ruler 同行映射", () => {
    mansions.forEach((m, i) => {
      expect(m.element, `${m.name}行`).toBe(ELEMENT_CYCLE[i % 7]);
      expect(m.ruler, `${m.name}主`).toBe(RULER_OF[m.element]);
    });
  });

  it("③ 关键动物锚（歌诀兽名抽验：蛟龙貉兔狐虎豹獬狼狗雉鸡乌猴猿犴羊獐马鹿蛇蚓）", () => {
    const ANIMALS = "蛟龙貉兔狐虎豹獬牛蝠鼠燕猪鱼狼狗雉鸡乌猴猿犴羊獐马鹿蛇蚓".split("");
    mansions.forEach((m, i) => expect(m.animal, `${m.name}兽`).toBe(ANIMALS[i]));
  });
});
