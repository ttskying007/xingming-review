/**
 * B576 守门：跨系结构锁第九面——七政地盘宫主（palace_config）≡ 果老《宫分所属》歌诀。
 *
 * 权威原文（《张果星宗》卷一·宫分所属歌，docs/gj/txt/zhangguo_xingzong.txt L35-48）：
 *   「子土宝瓶齐青位，丑土磨羯越扬州，寅木人马燕幽地，卯火天蝎宋豫求，
 *    辰金天秤郑兖分，巳水双女楚荆丘，午日三河周狮子，未月巨蟹秦雍留，
 *    申水益魏阴阳位，酉金赵冀是金牛，戌火白羊鲁徐郡，亥木双鱼卫豳收。」
 *
 * 分野登记（禁误统一）：
 * ① 果老同卷天经地纬篇（L424）明文：「切不可以寅亥二宫属木论也」——
 *    支神所属（寅卯木/巳午火/申酉金/亥子水/辰戌丑未土，即八字支五行）与
 *    地盘宫主（宫分所属歌）为**并存双体系**，禁止互相取代；
 * ② 地元爵星（qizheng_guanyao.JUE_STAR，星学大成地爵五言）按年支取星，
 *    与宫主不同概念（丑：宫主土星 vs 爵星水星），禁止混同。
 * 消费链：processor_natal L534 rulerStar → qizheng_bianyao 科甲星（命宫对宫宫主）。
 */
import { describe, it, expect } from "vitest";
import { PALACE_CONFIG } from "../../src/engine/palace_config";
import { JUE_STAR } from "../../src/engine/qizheng/qizheng_guanyao";

// 果老宫分所属歌诀（星曜名换算：土→土星、木→木星、火→火星、金→金星、水→水星）
const GONG_FEN_SUO_SHU: Record<string, string> = {
  子: "土星", 丑: "土星", 寅: "木星", 卯: "火星", 辰: "金星", 巳: "水星",
  午: "太阳", 未: "太阴", 申: "水星", 酉: "金星", 戌: "火星", 亥: "木星",
};

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("B576 七政地盘宫主≡果老宫分所属锁", () => {
  it("① palace_config.traditionalRuler 十二支 ≡ 果老宫分所属歌诀（全等）", () => {
    expect(PALACE_CONFIG).toHaveLength ? undefined : undefined;
    for (const z of DIZHI) {
      expect(PALACE_CONFIG[z], `宫主[${z}]`).toBeDefined();
      expect(PALACE_CONFIG[z].traditionalRuler, `宫主[${z}]`)
        .toBe(GONG_FEN_SUO_SHU[z]);
    }
  });

  it("② 分野在位：爵星≠宫主（丑宫主土星 vs 丑年爵星水星，两概念并存）", () => {
    expect(PALACE_CONFIG["丑"].traditionalRuler).toBe("土星");
    expect(JUE_STAR["丑"]).toBe("水星");
    expect(JUE_STAR["子"]).toBe("土星"); // 子年爵星=宫主（恰同），防混同断言靠丑
  });

  it("③ 支神所属分野律在位（果老 L424：八字支五行 ≠ 地盘宫主——卯支属木 vs 卯宫主火）", () => {
    // 八字支五行（寅卯木/巳午火/申酉金/亥子水/辰戌丑未土）
    const ZHISHEN: Record<string, string> = {
      寅: "木星", 卯: "木星", 巳: "火星", 午: "火星", 申: "金星", 酉: "金星",
      亥: "水星", 子: "水星", 辰: "土星", 戌: "土星", 丑: "土星", 未: "土星",
    };
    let diffCount = 0;
    for (const z of DIZHI) {
      if (ZHISHEN[z] !== PALACE_CONFIG[z].traditionalRuler) diffCount++;
    }
    // 两体系仅子/酉等少数巧合同位，余均异——断言差异面 ≥6 防误统一
    expect(diffCount).toBeGreaterThanOrEqual(6);
    expect(PALACE_CONFIG["卯"].traditionalRuler).toBe("火星");
    expect(ZHISHEN["卯"]).toBe("木星");
  });
});
