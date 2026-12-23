/**
 * B666 守门：斗首双表对拍锁——真 bug 29/30（斗首表 13/24 错 + 化气表 10/10 错）
 *
 * 斗首五行口诀（B666 网络取证，三僚玉函/炉传/玉环家通行传承）：
 * 「壬子巽巳辛戌土，乙庚辰酉是金神。坤申甲卯原属水，艮寅丁未木成林。
 *   癸丑丙午山属火，乾亥两山火同宗。」
 * 化气五行（五合化气，经典）：甲己化土、乙庚化金、丙辛化水、丁壬化木、戊癸化火。
 */
import { describe, expect, it } from "vitest";
import { DOUSHOU_WUXING, HUAQI_WUXING } from "../../src/engine/date_selection/doushou";

describe("B666 斗首双表对拍锁", () => {
  it("斗首二十四山逐位对拍口诀（土6/火6/木4/水4/金4）", () => {
    const canon: Record<string, string> = {
      壬: "土", 子: "土", 巽: "土", 巳: "土", 辛: "土", 戌: "土",
      癸: "火", 丑: "火", 丙: "火", 午: "火", 乾: "火", 亥: "火",
      艮: "木", 寅: "木", 丁: "木", 未: "木",
      甲: "水", 卯: "水", 坤: "水", 申: "水",
      乙: "金", 辰: "金", 庚: "金", 酉: "金",
    };
    expect(Object.keys(DOUSOU_WUXING_GUARD()).length).toBe(24);
    const cnt: Record<string, number> = { 土: 0, 火: 0, 木: 0, 水: 0, 金: 0 };
    for (const [shan, wx] of Object.entries(canon)) {
      expect(DOUSOU_WUXING_GUARD()[shan], `${shan}山`).toBe(wx);
      cnt[wx]++;
    }
    expect(cnt).toEqual({ 土: 6, 火: 6, 木: 4, 水: 4, 金: 4 });
  });

  it("化气五行逐干对拍五合化气（甲己土/乙庚金/丙辛水/丁壬木/戊癸火）", () => {
    expect(HUAQI_WUXING).toEqual({
      甲: "土", 己: "土", 乙: "金", 庚: "金", 丙: "水", 辛: "水",
      丁: "木", 壬: "木", 戊: "火", 癸: "火",
    });
  });
});

import * as doushou from "../../src/engine/date_selection/doushou";
function DOUSOU_WUXING_GUARD(): Record<string, string> {
  return doushou.DOUSHOU_WUXING;
}
