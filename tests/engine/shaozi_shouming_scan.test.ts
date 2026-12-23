/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子混天二期收口：流年（36·死位）/ 寿元全段扫描 黄金测试
 *
 * 权威基准：交付包 大定数排盘.html 自动推演卡调用语义 + HUNTIAN_CALC.js/DAYUN_CALC.js
 * 书例：男命 辛卯 戊戌 丁亥 己酉，天命 11522 / 地命 8552 / 人命 3744
 *   大运卦 = 雷火丰（上震下离）动爻 3；大运自月柱戊戌逆行（阴年男）。
 *   流年卦 = 火水未济（余 64）动爻 6。
 * 护栏要点：
 *   - 寿元扫描 = 流年链(nHex=9) 13–119 岁逐段 htShouMing；exact 段即寿年命中
 *   - 命中段条文经 getClauseById 回查（可能未收录 → null，诚实标注）
 *   - 流年扫描仅 36·死位一档，无臆造吉凶分级（B146 诚实化修正回归）
 */

import { describe, it, expect } from "vitest";
import {
  shaoziShoumingScan,
  shaoziLiunianScan,
  SHAOZI_QIYUN_DEFAULT,
} from "../../src/engine/shaozi/shaozi_shouming";
import { shaoziLiunianZaiHuo } from "../../src/engine/shaozi/shaozi_huntian";

const PILLARS = ["辛卯", "戊戌", "丁亥", "己酉"] as const;
const TIAN = 11522;
const DI = 8552;
const REN = 3744;

describe("shaoziShoumingScan 寿元全段扫描（交付包寿命卡语义）", () => {
  const r = shaoziShoumingScan({ pillars: PILLARS, sex: "男", tianMing: TIAN, diMing: DI, renMing: REN });

  it("结构：默认起运 3；流年链 9 卦 × 6 爻 = 54 段（13–119 岁全覆盖）", () => {
    expect(r.qiyunAge).toBe(SHAOZI_QIYUN_DEFAULT);
    expect(r.rows).toHaveLength(54);
    expect(r.rows[0].ageStart).toBe(13);
    expect(r.rows[53].ageStart).toBe(119);
    // 岁段连续：每段 2 岁
    for (let i = 1; i < r.rows.length; i++) {
      expect(r.rows[i].ageStart - r.rows[i - 1].ageStart).toBe(2);
    }
  });

  it("段结构不变量：爻阴阳与纳甲干支逐段携带；大运映射随起运推进", () => {
    for (const row of r.rows) {
      expect(row.gz).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      expect(row.dayunGz).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      expect(typeof row.sum).toBe("number");
      expect(typeof row.exact).toBe("boolean");
    }
    // 起运 3：13 岁落第 2 步大运（idx=1），第 8 步后 clamp
    expect(r.rows[0].dayunGz).toBe("丙申");
  });

  it("hits 与 rows.exact 一致；命中段带寿年与条文号（书例自洽性）", () => {
    for (const h of r.hits) {
      expect(h.exact).toBe(true);
      // 寿年：逢阳爻取奇数岁、逢阴爻取偶数岁（岁段恒自奇数岁起）
      expect(h.shouYear).toBe(h.yang ? h.ageStart : h.ageEnd);
      expect(h.tiaowen).toBeTypeOf("number");
    }
    expect(r.hits).toEqual(r.rows.filter((x) => x.exact));
  });

  it("无命中时 note 为交付包原文提示；有命中时 note 为空", () => {
    if (r.hits.length === 0) {
      expect(r.note).toContain("无被 36 除尽之岁段");
      expect(r.note).toContain("寿数不在此限内");
    } else {
      expect(r.note).toBe("");
    }
  });

  it("起运岁参与大运映射：qiyun=8 时 13 岁应落第 1 步（丁酉）", () => {
    const r8 = shaoziShoumingScan({ pillars: PILLARS, sex: "男", tianMing: TIAN, diMing: DI, renMing: REN, qiyunAge: 8 });
    expect(r8.rows[0].dayunGz).toBe("丁酉");
    expect(r8.qiyunAge).toBe(8);
  });
});

describe("shaoziLiunianScan 流年全段扫描（交付包流年卡语义）", () => {
  const r = shaoziLiunianScan({ pillars: PILLARS, sex: "男", tianMing: TIAN, diMing: DI, renMing: REN });

  it("结构：默认 nHex=6 → 36 段（13–83 岁）；动爻段标记 isDong", () => {
    expect(r.rows).toHaveLength(36);
    expect(r.rows[0].ageStart).toBe(13);
    // 每卦首段为动爻段（0,6,12,...）
    for (let j = 0; j < 6; j++) {
      expect(r.rows[j * 6].isDong).toBe(true);
    }
  });

  it("书例自洽：流年卦=火水未济（首段卦名，交付包原文带上下卦前缀）", () => {
    expect(r.rows[0].hexName).toBe("火水未济");
  });

  it("诚实化：死位段 si=true 且仅死位一档；非死位段无臆造分级字段", () => {
    for (const row of r.rows) {
      expect(typeof row.si).toBe("boolean");
      if (row.si) {
        expect(row.yu).toBe(36);
        expect(r.deathPositions).toContain(row);
      } else {
        expect(row.yu).toBeLessThanOrEqual(36);
      }
    }
    expect(r.deathPositions).toEqual(r.rows.filter((x) => x.si));
  });
});

describe("shaoziLiunianZaiHuo B146 诚实化修正回归", () => {
  it("36 秘数=死 → 大凶（唯一凶档）", () => {
    const r = shaoziLiunianZaiHuo("甲子", true, 999, 2, 25);
    expect(r.level).toBe("大凶");
    expect(r.isDeath).toBe(true);
    expect(r.note).toContain("死位");
  });

  it("非死位 → 平（不再按卦名臆造吉/凶分级）", () => {
    const r = shaoziLiunianZaiHuo("乙丑", true, 1234, 5678, 35);
    expect(r.isDeath).toBe(false);
    expect(r.level).toBe("平");
    expect(r.note).toContain("不臆造");
  });
});
