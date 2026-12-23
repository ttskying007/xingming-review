import { describe, it, expect } from "vitest";
import { NAYIN_MAP } from "../../src/engine/bazi/ganzhi";
import { getNayin, getNayinElement, getNayinByElement } from "../../src/engine/bazi/bazi_nayin";

/**
 * B2541 六十甲子纳音全表独立对拍锁（A 方向·批算准确性）
 *
 * 语证锚：通行六十甲子纳音歌（《梦溪笔谈》六十甲子纳音法／《协纪辨方书》），
 * 30 对双干支共一纳音，五行序列每两组递进：金火木土金 → 火→水→土→金→木 …
 * 结构规律（沈括隔八相生）：每 2 干支一组，组内同纳音；三十组五行按
 * 「金火木土金 / 火水土金木 / 水火土木水 / 土金水火土 / 木水火土木 / 金木土水金」
 * 十二行六列轮转。
 *
 * 本锁内置独立参考表（甲子起手 30 组，古籍通行顺序），
 * 与引擎 NAYIN_MAP 全 60 项逐位对拍 + 结构不变量双验。
 */

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";

// 独立参考表：6 行×5 组（每组 2 干支共 1 纳音），依六十甲子纳音歌通行顺序
const REF_PAIRS: string[][] = [
  ["海中金", "炉中火", "大林木", "路旁土", "剑锋金"],
  ["山头火", "涧下水", "城头土", "白蜡金", "杨柳木"],
  ["泉中水", "屋上土", "霹雳火", "松柏木", "长流水"],
  ["砂石金", "山下火", "平地木", "壁上土", "金箔金"],
  ["覆灯火", "天河水", "大驿土", "钗钏金", "桑柘木"],
  ["大溪水", "沙中土", "天上火", "石榴木", "大海水"],
];

function refNayin(i: number): string {
  // i: 0..59 甲子序；每 2 项一组，组 idx=i>>1（0..29），行=idx/5，列=idx%5
  const group = i >> 1;
  return REF_PAIRS[Math.floor(group / 5)][group % 5];
}

describe("B2541 六十甲子纳音全表独立对拍", () => {
  it("锁1 全 60 干支纳音逐位对拍（独立参考表）", () => {
    for (let i = 0; i < 60; i++) {
      const gz = GAN[i % 10] + ZHI[i % 12];
      expect(NAYIN_MAP[gz], `${gz}`).toBe(refNayin(i));
      expect(getNayin(gz), `${gz} getNayin`).toBe(refNayin(i));
    }
  });

  it("锁2 结构不变量：30 对双干支同纳音 + 每组五行 = 组尾字", () => {
    for (let g = 0; g < 30; g++) {
      const a = GAN[(g * 2) % 10] + ZHI[(g * 2) % 12];
      const b = GAN[(g * 2 + 1) % 10] + ZHI[(g * 2 + 1) % 12];
      expect(NAYIN_MAP[a]).toBe(NAYIN_MAP[b]); // 同组同纳音
      expect(getNayinElement(NAYIN_MAP[a])).toBe(NAYIN_MAP[a].slice(-1)); // 五行=尾字
    }
    // 60 项无缺漏
    expect(Object.keys(NAYIN_MAP).length).toBe(60);
  });

  it("锁3 五行分布：每行 5 组=金火木土金式轮转（各 12 干支/五行）+ 分类导出一致", () => {
    const byEl = getNayinByElement();
    // 导出格式为「甲子(海中金)」格式化串——解析干支后复验
    for (const el of ["金", "木", "水", "火", "土"]) {
      expect(byEl[el].length, `五行${el}`).toBe(12);
      for (const item of byEl[el]) {
        const gz = item.slice(0, 2);
        expect(NAYIN_MAP[gz], `${gz}`).toBeTruthy();
        expect(NAYIN_MAP[gz].slice(-1), `${gz} 归类`).toBe(el);
      }
    }
  });
});
