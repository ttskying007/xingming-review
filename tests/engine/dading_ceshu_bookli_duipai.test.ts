/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B389 策数起卦（dading_ceshu.ts）书例对拍测试
 *
 * 权威锚：
 * - 源系：马川《铁板神数解析》皇极起数法链路 + 607133704-大定神数.doc
 *   「六十甲子天地立成定数」表（在库补充资料，与 AGENTS.md 权威基线
 *   temp_dading_zip 交付包为平行流派，本测试仅锁定模块自洽性，不接线）。
 * - 书例：dading_ceshu.ts 头注与各函数 docstring 所载书例样本逐一直录
 *   （先天命数三例、人元数四分支、六亲命数例一例二、生效生肖例二四爻、
 *   辟卦六样本）。
 * - B388 孤儿审计顺延：本模块 305 行 0 测试 0 消费，测试锁定防回归，
 *   生产链维持不接线（dading_runner 走 dading_engine 分宫照策主链）。
 */
import { describe, expect, it } from "vitest";
import {
  CS_CE_SHU,
  CS_LIANSHAN,
  CS_NIAN_CHUSHU,
  RENYUAN_PIGUA,
  SHENGXIAO_RANGE,
  TAIXUAN_SHU,
  TIANDI_LICHENG,
  csGeShiJia,
  csLaoShao,
  csLiuQinMingShu,
  csLiuQinShengXiao,
  csNianChuShu,
  csQianBaiJia,
  csRenYuanPiGua,
  csRenYuanShu,
  csXianTianMing,
  csYinYangJiaCe,
  huangjiZongGua,
  type CsPillars,
} from "../../src/engine/dading/dading_ceshu.ts";

describe("B389 策数起卦书例对拍", () => {
  it("先天命数三书例：月序+3-时序（负则+12）", () => {
    // 书例：十二月卯时 12+3-4=11；三月寅时 3+3-3=3；十月巳时 10+3-6=7
    expect(csXianTianMing(12, 4)).toBe(11); // 卯=4
    expect(csXianTianMing(3, 3)).toBe(3);   // 寅=3
    expect(csXianTianMing(10, 6)).toBe(7);  // 巳=6
    // 负则+12 回绕：正月亥时 1+3-12=-8 → 4
    expect(csXianTianMing(1, 12)).toBe(4);
  });

  it("人元数四分支常数边界矩阵（A/B 阈值 7/6）", () => {
    // A<7,B<7→6；A<7,B>6→11；A>6,B<7→31；A>6,B>6→36
    // C=(天元×5+地元×5+世+动-常数)×30+生日
    // 用可反解的样本锁定常数分支：A=3+3=6(<7), B=1+1=2(<7)→6
    //   (15+15+1+1-6)*30+10 = 26*30+10 = 790
    expect(csRenYuanShu(3, 3, 1, 1, 10)).toBe(790);
    // A=3+3=6(<7), B=6+1=7(>6)→11: (15+15+6+1-11)*30+5 = 26*30+5 = 785
    expect(csRenYuanShu(3, 3, 6, 1, 5)).toBe(785);
    // A=4+4=8(>6), B=2+1=3(<7)→31: (20+20+2+1-31)*30+1 = 12*30+1 = 361
    expect(csRenYuanShu(4, 4, 2, 1, 1)).toBe(361);
    // A=4+4=8(>6), B=3+4=7(>6)→36: (20+20+3+4-36)*30+2 = 11*30+2 = 332
    expect(csRenYuanShu(4, 4, 3, 4, 2)).toBe(332);
  });

  it("辟卦六书例样本查表，未知返回 null", () => {
    expect(csRenYuanPiGua(270)).toBe("姤");   // 实例一 天风姤
    expect(csRenYuanPiGua(423)).toBe("泰");   // 实例二 地天泰
    expect(csRenYuanPiGua(532)).toBe("观");   // 观卦例
    expect(csRenYuanPiGua(614)).toBe("遁");   // 六亲例二
    expect(csRenYuanPiGua(804)).toBe("乾");   // 乾卦例
    expect(csRenYuanPiGua(882)).toBe("临");   // 六亲例一
    expect(csRenYuanPiGua(1)).toBeNull();     // 未收录→null
  });

  it("六亲先天命数例一例二（0 按 12，>12 减 12）", () => {
    // 例一 本人3 → 父4 母2 子女12（12-3=9? 不，子女=-3→0→按12）
    expect(csLiuQinMingShu(3, "父")).toBe(4);
    expect(csLiuQinMingShu(3, "母")).toBe(2);
    expect(csLiuQinMingShu(3, "子女")).toBe(12); // 3-3=0→12
    // 例二 本人7 → 父8 母6 子4
    expect(csLiuQinMingShu(7, "父")).toBe(8);
    expect(csLiuQinMingShu(7, "母")).toBe(6);
    expect(csLiuQinMingShu(7, "子女")).toBe(4);
    // 上溢回绕：本人12+父(+1)=13→1
    expect(csLiuQinMingShu(12, "父")).toBe(1);
  });

  it("六亲生肖范围例二四爻（太玄数和个位→范围组）", () => {
    // 书例实例二：辛卯 7+6=13→3 寅申巳亥；己亥 9+4=13→3；辛巳 7+7=14→4 子午卯酉；己丑 9+8=17→7 子午卯酉
    expect(csLiuQinShengXiao("辛卯")).toEqual(["寅", "申", "巳", "亥"]);
    expect(csLiuQinShengXiao("己亥")).toEqual(["寅", "申", "巳", "亥"]);
    expect(csLiuQinShengXiao("辛巳")).toEqual(["子", "午", "卯", "酉"]);
    expect(csLiuQinShengXiao("己丑")).toEqual(["子", "午", "卯", "酉"]);
    // 太玄数直锚：甲己子午9 乙庚丑未8 丙辛寅申7 丁壬卯酉6 戊癸辰戌5 巳亥4
    expect(TAIXUAN_SHU["甲"]).toBe(9);
    expect(TAIXUAN_SHU["巳"]).toBe(4);
    // 范围组：一四七十→子午卯酉 二五八十一→辰戌丑未 三六九十二→寅申巳亥
    expect(SHENGXIAO_RANGE[10]).toEqual(["子", "午", "卯", "酉"]);
    expect(SHENGXIAO_RANGE[11]).toEqual(["辰", "戌", "丑", "未"]);
    expect(SHENGXIAO_RANGE[12]).toEqual(["寅", "申", "巳", "亥"]);
    // 非法干支返回 []
    expect(csLiuQinShengXiao("辛")).toEqual([]);
  });

  it("连山卦序/先天策数/年除数全表锁定", () => {
    // 连山卦序：1艮2兑3坎4离5震6巽7借巽8坤9乾（0空缺）
    expect(CS_LIANSHAN[1]).toBe("艮");
    expect(CS_LIANSHAN[7]).toBe("巽"); // 7 借巽
    expect(CS_LIANSHAN[9]).toBe("乾");
    expect(CS_LIANSHAN[0]).toBeNull();
    // 先天策数 = 先天卦序×6+120：乾126 兑132 离138 震144 巽150 坎156 艮162 坤168
    expect(CS_CE_SHU["乾"]).toBe(126);
    expect(CS_CE_SHU["坤"]).toBe(168);
    expect(CS_CE_SHU["巽"]).toBe(150);
    // 年除数：甲乙-11 丙丁-3 戊己-11 庚辛-4 壬癸-9
    expect(CS_NIAN_CHUSHU["甲"]).toBe(11);
    expect(CS_NIAN_CHUSHU["丙"]).toBe(3);
    expect(CS_NIAN_CHUSHU["壬"]).toBe(9);
    expect(csNianChuShu("甲")).toBe(11);
  });

  it("天地立成定数表抽样 + 老少判定 + 阴阳加策", () => {
    // 表 60 组完整（30 阴干支 + 30 阳干支）
    expect(Object.keys(TIANDI_LICHENG).length).toBe(60);
    // 抽样：阴干癸×阴支丑=183；阳干甲×阳支子=112
    expect(TIANDI_LICHENG["癸丑"]).toBe(183);
    expect(TIANDI_LICHENG["甲子"]).toBe(112);
    // 老少：老阳(子寅辰)+老阴(未酉亥)；少阳(午申戌)+少阴(丑卯巳)
    expect(csLaoShao("甲子")).toBe("老");
    expect(csLaoShao("乙未")).toBe("老");
    expect(csLaoShao("丙午")).toBe("少");
    expect(csLaoShao("丁丑")).toBe("少");
    // 阴阳加策：老多(>2)+720；少多(<2)+360；老少相等(=2)+720
    const lao3: CsPillars = { year: "甲子", month: "乙未", day: "丙辰", hour: "丁亥" };
    const shao3: CsPillars = { year: "丙午", month: "丁丑", day: "戊寅", hour: "己戌" };
    const ping2: CsPillars = { year: "甲子", month: "丁丑", day: "戊戌", hour: "己亥" };
    expect(csYinYangJiaCe(lao3)).toBe(720);
    expect(csYinYangJiaCe(shao3)).toBe(360);
    expect(csYinYangJiaCe(ping2)).toBe(720);
  });

  it("千百加/个十加（>9减9）", () => {
    expect(csQianBaiJia(1234)).toBe(3);   // 千1+百2=3
    expect(csQianBaiJia(1290)).toBe(3);   // 千1+百2=3
    expect(csGeShiJia(1234)).toBe(7);     // 十3+个4=7
    expect(csGeShiJia(1189)).toBe(8);     // 十8+个9=17>9→17-9=8
  });

  it("皇极玄机总卦端到端（定数和→加减→拆位→连山合卦）", () => {
    // 构造链路自洽样本：癸丑×4（丑=少阴→全少→+360）；年干癸→-9；动卦离(138)+震(144)=282
    // 定数和=183×4=732；总策=732+360+282-9=1365 → 千百=1+3=4→连山离；个十=6+5=11→2→兑 → 离兑合
    const r = huangjiZongGua(
      { year: "癸丑", month: "癸丑", day: "癸丑", hour: "癸丑" },
      ["离", "震"],
    );
    expect(r.siZhuHe).toBe(732);
    expect(r.jiaCe).toBe(360);
    expect(r.nianChuShu).toBe(9);
    expect(r.dongGuaCe).toBe(282);
    expect(r.zongCeShu).toBe(1365);
    expect(r.qianBai).toBe(4);
    expect(r.geShi).toBe(2);
    expect(r.shangGua).toBe("离");
    expect(r.xiaGua).toBe("兑");
    expect(r.zongGua).toBe("离兑合");
  });
});
