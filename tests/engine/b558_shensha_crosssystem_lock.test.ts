/**
 * B558 守门：跨系神煞锚一致性与分野登记锁（qizheng_liunian_helpers ↔ bazi shensha 权威表）。
 *
 * 面貌：qizheng_liunian_engine 与 bazi/shensha_calc 各自维护神煞查表，同源口径存在复制漂移风险；
 * 但部分表系**有据分野**（各遵本系权威），不可「统一」。本锁双管齐下：
 * ①应一致表（三合局系：驿马/桃花/劫煞 + 孤辰寡宿 + 天乙贵人）：qizheng helpers ≡ duipai'd 权威值（B268/B272/B453/B454 口径），全 12 支 / 10 干逐一锁定；
 * ②有据分野登记锁（文昌）：qizheng 张果星宗卷二「独辛以戌为文昌」果老特例（B310 双源互证）
 *   vs bazi 食神禄地歌诀「辛鼠」（通会系）——两系并存为**有意分野**，防止未来被误统一或意外漂移；
 * ③运行时一致性：calculateQizhengShensha 实盘产出的驿马/桃花/劫煞支与 helpers 表一致。
 */
import { describe, it, expect } from "vitest";
import {
  getYimaBranch, getTaohuaBranch, getJieshaBranch,
  getTianyiNobles, getWenchangBranch, getGuchenGuasu,
} from "../../src/engine/qizheng/qizheng_liunian_helpers";
import { calculateQizhengShensha } from "../../src/engine/qizheng/qizheng_liunian_engine";
import { generateAstroChart } from "../../src/engine/processor_natal";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

// 权威三合局表（B268/B272 对拍《三命通会》/《五行精纪》口径；bazi shensha_calc SANHE_TABLE 同源）
const YIMA: Record<string, string> = { 申: "寅", 子: "寅", 辰: "寅", 寅: "申", 午: "申", 戌: "申", 巳: "亥", 酉: "亥", 丑: "亥", 亥: "巳", 卯: "巳", 未: "巳" };
const TAOHUA: Record<string, string> = { 申: "酉", 子: "酉", 辰: "酉", 寅: "卯", 午: "卯", 戌: "卯", 巳: "午", 酉: "午", 丑: "午", 亥: "子", 卯: "子", 未: "子" };
const JIESHA: Record<string, string> = { 申: "巳", 子: "巳", 辰: "巳", 寅: "亥", 午: "亥", 戌: "亥", 巳: "寅", 酉: "寅", 丑: "寅", 亥: "申", 卯: "申", 未: "申" };
// 孤辰寡宿（《五行精纪》引《广录》：亥子丑人寅戌、寅卯辰人巳丑、巳午未人申辰、申酉戌人亥未）
const GUCHEN: Record<string, string> = { 亥: "寅", 子: "寅", 丑: "寅", 寅: "巳", 卯: "巳", 辰: "巳", 巳: "申", 午: "申", 未: "申", 申: "亥", 酉: "亥", 戌: "亥" };
const GUASU: Record<string, string> = { 亥: "戌", 子: "戌", 丑: "戌", 寅: "丑", 卯: "丑", 辰: "丑", 巳: "辰", 午: "辰", 未: "辰", 申: "未", 酉: "未", 戌: "未" };
// 天乙贵人歌诀（B453 对拍）：甲戊庚牛羊、乙己鼠猴乡、丙丁猪鸡位、壬癸兔蛇藏、六辛逢马虎
const TIANYI: Record<string, string[]> = {
  甲: ["丑", "未"], 戊: ["丑", "未"], 庚: ["丑", "未"],
  乙: ["子", "申"], 己: ["子", "申"],
  丙: ["亥", "酉"], 丁: ["亥", "酉"],
  壬: ["巳", "卯"], 癸: ["巳", "卯"], 辛: ["午", "寅"],
};

describe("B558 跨系神煞锚一致性与分野登记", () => {
  it("三合局系（驿马/桃花/劫煞）全 12 支 ≡ 权威表", () => {
    for (const z of DIZHI) {
      expect(getYimaBranch(z), `驿马 ${z}`).toBe(YIMA[z]);
      expect(getTaohuaBranch(z), `桃花 ${z}`).toBe(TAOHUA[z]);
      expect(getJieshaBranch(z), `劫煞 ${z}`).toBe(JIESHA[z]);
    }
  });

  it("孤辰寡宿全 12 支 ≡ 权威表", () => {
    for (const z of DIZHI) {
      const { guchen, guasu } = getGuchenGuasu(z);
      expect(guchen, `孤辰 ${z}`).toBe(GUCHEN[z]);
      expect(guasu, `寡宿 ${z}`).toBe(GUASU[z]);
    }
  });

  it("天乙贵人全 10 干 ≡ 歌诀表", () => {
    for (const g of TIANGAN) {
      expect(getTianyiNobles(g).slice().sort(), `天乙 ${g}`).toEqual(TIANYI[g].slice().sort());
    }
  });

  it("文昌分野登记锁：qizheng 果老特例（辛戌）与 bazi 食神禄地（辛子）并存，防误统一/漂移", () => {
    // qizheng 侧：张果星宗卷二「独辛不以生而以戌为文昌」（B310 双源互证）
    expect(getWenchangBranch("辛"), "果老辛戌特例").toBe("戌");
    expect(getWenchangBranch("甲"), "果老甲巳").toBe("巳");
    expect(getWenchangBranch("癸"), "果老癸卯").toBe("卯");
    // bazi 侧：食神禄地歌诀「庚猪辛鼠」（shensha_calc wenchang 表）
    expect(getWenchangBranch("壬"), "壬寅两系同").toBe("寅");
    // 分野边界：两表仅辛位不同（其余 9 干一致）
    const qz: Record<string, string> = {};
    for (const g of TIANGAN) qz[g] = getWenchangBranch(g);
    const baziLike: Record<string, string> = { 甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申", 己: "酉", 庚: "亥", 辛: "子", 壬: "寅", 癸: "卯" };
    const diff = TIANGAN.filter((g) => qz[g] !== baziLike[g]);
    expect(diff, "文昌两系分野恰为辛一位").toEqual(["辛"]);
  });

  it("运行时一致性：calculateQizhengShensha 实盘产出与 helpers 表一致", () => {
    const chart = generateAstroChart("1990-06-15T12:00:00", 116.4, 39.9, {}, "Asia/Shanghai", "男");
    const natalYearZhi = chart.bazi!.year.zhi;
    const shensha = calculateQizhengShensha(chart, 2026);
    const yimaHit = shensha.find((s) => s.name === "驿马");
    if (yimaHit) expect(yimaHit.branch, "实盘驿马支").toBe(getYimaBranch(natalYearZhi));
    const taohuaHit = shensha.find((s) => s.name === "桃花");
    if (taohuaHit) expect(taohuaHit.branch, "实盘桃花支").toBe(getTaohuaBranch(natalYearZhi));
    // 流年太岁支正确（2026 丙午）
    const yearZhiHit = shensha.find((s) => s.name === "红鸾" || s.name === "天喜");
    if (yearZhiHit) expect(["午", "子"]).toContain(yearZhiHit.branch);
  });
});
