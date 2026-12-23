/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定新编流年全周期引擎验证
 *
 * 锚点：木匠命 甲子/丙寅/戊寅/壬子
 * - 先天元数 = 84+10+72+84+720 = 970
 * - 中天会数 = 先天元数 + Σ纳音生数
 * - 后天运数 = 中天会数 + Σ纳音成数
 */

import { describe, it, expect } from "vitest";
import {
  xianTianYuanShu, liuNian, guaQianHou, xiangYing,
  baziShensha, fullLife, yueShu, riShu,
  zhongTian, houTianShu, shouZhong,
  yearGz, gzOf, gzIndex, digitsOf,
} from "../../src/engine/dading/dading_yuncheng.ts";

const NIAN_GZ = "甲子";
const YUE_GZ = "丙寅";
const RI_GZ = "戊寅";
const SHI_GZ = "壬子";

describe("干支工具函数", () => {
  it("gzOf(0) = 甲子", () => {
    expect(gzOf(0)).toBe("甲子");
  });

  it("gzIndex(甲子) = 0", () => {
    expect(gzIndex("甲子")).toBe(0);
  });

  it("yearGz(1984) = 甲子", () => {
    expect(yearGz(1984)).toBe("甲子");
  });

  it("yearGz(2024) = 甲辰", () => {
    expect(yearGz(2024)).toBe("甲辰");
  });
});

describe("先天元数 xianTianYuanShu", () => {
  const r = xianTianYuanShu(NIAN_GZ, YUE_GZ, RI_GZ, SHI_GZ);

  it("四柱大定数明细", () => {
    expect(r.detail).toHaveLength(4);
    expect(r.detail[0]).toMatchObject({ gz: "甲子", dading: 84 });
    expect(r.detail[1]).toMatchObject({ gz: "丙寅", dading: 10 });
    expect(r.detail[2]).toMatchObject({ gz: "戊寅", dading: 72 });
    expect(r.detail[3]).toMatchObject({ gz: "壬子", dading: 84 });
  });

  it("四柱大定数之和 = 250", () => {
    expect(r.sum).toBe(250);
  });

  it("错数720（年支子∈子寅辰未酉亥）", () => {
    expect(r.extra).toBe(720);
    expect(r.extraName).toContain("错数720");
  });

  it("先天元数 = 250 + 720 = 970", () => {
    expect(r.total).toBe(970);
  });

  it("数位拆解：0970", () => {
    expect(r.digits.qian).toBe(0);
    expect(r.digits.bai).toBe(9);
    expect(r.digits.shi).toBe(7);
    expect(r.digits.ge).toBe(0);
  });
});

describe("流年数 liuNian", () => {
  const r = liuNian(970, "甲子");

  it("流年数 = 先天元数 + 太岁大定数", () => {
    expect(r).not.toBeNull();
    expect(r!.taiSuiDading).toBe(84);
    expect(r!.value).toBe(970 + 84);
  });

  it("无效干支返回 null", () => {
    expect(liuNian(970, "甲丑")).toBeNull();
  });
});

describe("卦前后 guaQianHou", () => {
  it("坤在乾前 → 作事反复", () => {
    const dg = digitsOf(8900);
    const notes = guaQianHou(dg);
    expect(notes.some(n => n.includes("坤在乾前"))).toBe(true);
  });

  it("兑在离前 → 作事反复", () => {
    const dg = digitsOf(2400);
    const notes = guaQianHou(dg);
    expect(notes.some(n => n.includes("兑在离前"))).toBe(true);
  });

  it("正常顺序无提示", () => {
    const dg = digitsOf(1234);
    const notes = guaQianHou(dg);
    expect(notes).toHaveLength(0);
  });
});

describe("太岁相应 xiangYing", () => {
  it("太岁冲本命年支", () => {
    const notes = xiangYing("子", "午");
    expect(notes.some(n => n.includes("相冲"))).toBe(true);
  });

  it("太岁合本命年支", () => {
    const notes = xiangYing("子", "丑");
    expect(notes.some(n => n.includes("六合"))).toBe(true);
  });

  it("太岁还元", () => {
    const notes = xiangYing("子", "子");
    expect(notes.some(n => n.includes("还元"))).toBe(true);
  });

  it("无冲无合无提示", () => {
    const notes = xiangYing("子", "寅");
    expect(notes).toHaveLength(0);
  });
});

describe("八字式神煞 baziShensha", () => {
  it("日干临官 → 禄", () => {
    // 甲日干，targetZhi=寅（甲的临官）
    const hits = baziShensha("甲", "子", "寅", "寅");
    expect(hits.some(h => h.name.includes("禄"))).toBe(true);
  });

  it("年支三合驿马", () => {
    // 年支子（申子辰三合），驿马=寅
    const hits = baziShensha("甲", "子", "寅", "寅");
    expect(hits.some(h => h.name.includes("驿马"))).toBe(true);
  });
});

describe("中天会数 zhongTian", () => {
  const r = zhongTian(970, [NIAN_GZ, YUE_GZ, RI_GZ, SHI_GZ]);

  it("纳音生数明细", () => {
    expect(r.detail).toHaveLength(4);
    // 甲子=海中金(金), 丙寅=炉中火(火), 戊寅=城头土(土), 壬子=桑柘木(木)
    expect(r.detail[0].nayin).toBe("金");
    expect(r.detail[1].nayin).toBe("火");
    expect(r.detail[2].nayin).toBe("土");
    expect(r.detail[3].nayin).toBe("木");
  });

  it("中天会数 = 先天元数 + Σ纳音生数", () => {
    // 金28+火14+土35+木21 = 98
    expect(r.add).toBe(98);
    expect(r.value).toBe(970 + 98);
  });
});

describe("后天运数 houTianShu（B3935 改名）", () => {
  const zt = zhongTian(970, [NIAN_GZ, YUE_GZ, RI_GZ, SHI_GZ]);
  const r = houTianShu(zt.value, [NIAN_GZ, YUE_GZ, RI_GZ, SHI_GZ]);

  it("纳音成数明细", () => {
    expect(r.detail).toHaveLength(4);
  });

  it("后天运数 = 中天会数 + Σ纳音成数", () => {
    // 金196+火98+土245+木147 = 686
    expect(r.add).toBe(686);
    expect(r.value).toBe(zt.value + 686);
  });
});

describe("寿终推算 shouZhong", () => {
  it("男命除9", () => {
    const r = shouZhong(970, "男");
    expect(r.div).toBe(9);
    expect(r.shang).toBe(Math.floor(970 / 9));
  });

  it("女命除8", () => {
    const r = shouZhong(970, "女");
    expect(r.div).toBe(8);
    expect(r.shang).toBe(Math.floor(970 / 8));
  });
});

describe("月数 yueShu", () => {
  it("月数 = 流年数 + 月建大定数", () => {
    const r = yueShu(1054, "丙寅");
    expect(r).not.toBeNull();
    expect(r!.yueJianDading).toBe(10);
    expect(r!.value).toBe(1054 + 10);
  });

  it("无效月建返回 null", () => {
    expect(yueShu(1054, "甲丑")).toBeNull();
  });
});

describe("日数 riShu", () => {
  it("日数 = 月数 + 日建大定数", () => {
    const r = riShu(1064, "戊寅");
    expect(r).not.toBeNull();
    expect(r!.riJianDading).toBe(72);
    expect(r!.value).toBe(1064 + 72);
  });
});

describe("全周期批算 fullLife", () => {
  const r = fullLife({
    nianGz: NIAN_GZ,
    yueGz: YUE_GZ,
    riGz: RI_GZ,
    shiGz: SHI_GZ,
    birthYear: 1984,
    years: 10,
    gender: "男",
  });

  it("先天元数=970", () => {
    expect(r.yuanShu.total).toBe(970);
  });

  it("返回10年流年", () => {
    expect(r.rows).toHaveLength(10);
  });

  it("首年虚岁1岁", () => {
    expect(r.rows[0].age).toBe(1);
    expect(r.rows[0].year).toBe(1984);
  });

  it("每行包含完整字段", () => {
    for (const row of r.rows) {
      expect(row.taiSui).toBeTruthy();
      expect(row.liuNianShu).toBeGreaterThan(0);
      expect(row.seasons).toBeDefined();
      expect(typeof row.verdict).toBe("string");
    }
  });

  it("性别注释", () => {
    expect(r.gender).toBe("男");
    expect(r.genderNote).toContain("男命");
  });
});
