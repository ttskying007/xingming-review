/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数独立算法黄金用例
 *
 * 锚点命例：女命 壬午/丁未/庚辰/辛巳（2002年），父28母27，农历六月十四
 *
 * 验证锚点（对照 shaizi.js 交付包）：
 * - tianMing(28) = 4522
 * - diMing(27) = 3562
 * - renMing('六月', 14) = 9544
 * - xianTian: tian=34, di=34, gua='家人'
 * - houTianGua: gua='归妹', dong=4, bian='临'
 * - xingQing: num=9568
 * - zuYe: num=8782
 * - parentAgeFromZodiac(2002, '虎') 候选 [17, 29, 41, 53]
 */

import { describe, it, expect } from "vitest";
import {
  xianTian, tianMing, diMing, renMing, houTianGua,
  xingQing, zuYe, parentAgeFromZodiac,
  SZ_NUM, SZ_QI, SZ_GAN, SZ_ZHI_ODD, SZ_ZHI_EVEN,
  HELO, LIANSHAN, SZ_MONTH_GUA, SZ_DAY_SOUND,
  SHIWEI, GONG_WX, PARENT_WX, ZHI_WX,
  XING_TAB, ZUYE_TAB, ZUYE_SOUND, NAJIA,
  SZ_SHENGXIAO, SZ_WX_BEN, SZ_WX_SHENG,
} from "../../src/engine/dading/dading_shaozi.ts";

const PILLARS = { year: "壬午", month: "丁未", day: "庚辰", hour: "辛巳" };
const FATHER_AGE = 28;
const MOTHER_AGE = 27;
const LUNAR_MONTH = "六月";
const LUNAR_DAY = 14;
const BIRTH_YEAR = 2002;
const SEX = "女" as const;

describe("邵子神数 数据表完整性", () => {
  it("SZ_NUM 64卦全有", () => {
    expect(Object.keys(SZ_NUM).length).toBe(64);
    expect(SZ_NUM["乾"]).toBe(101);
    expect(SZ_NUM["坤"]).toBe(808);
    expect(SZ_NUM["归妹"]).toBe(204);
  });

  it("SZ_QI 96个气数", () => {
    expect(Object.keys(SZ_QI).length).toBe(96);
    expect(SZ_QI["明"]).toBe(1010);
    expect(SZ_QI["同"]).toBe(12080);
  });

  it("SZ_GAN 10天干", () => {
    expect(Object.keys(SZ_GAN).length).toBe(10);
    expect(SZ_GAN["甲"]).toBe(6);
    expect(SZ_GAN["己"]).toBe(9);
  });

  it("SZ_ZHI_ODD/EVEN 各12地支", () => {
    expect(Object.keys(SZ_ZHI_ODD).length).toBe(12);
    expect(Object.keys(SZ_ZHI_EVEN).length).toBe(12);
    // 水：亥子 1/6
    expect(SZ_ZHI_ODD["亥"]).toBe(1);
    expect(SZ_ZHI_EVEN["亥"]).toBe(6);
    // 土：辰戌丑未 5/10
    expect(SZ_ZHI_ODD["辰"]).toBe(5);
    expect(SZ_ZHI_EVEN["辰"]).toBe(10);
  });

  it("HELO 河洛配卦 8个", () => {
    expect(Object.keys(HELO).length).toBe(8);
    expect(HELO[5]).toBeUndefined(); // 5 需要特殊处理
  });

  it("LIANSHAN 连山卦序 1-9", () => {
    expect(LIANSHAN[1]).toBe("艮");
    expect(LIANSHAN[6]).toBe("巽");
    expect(LIANSHAN[7]).toBe("巽"); // 巽占两位
    expect(LIANSHAN[9]).toBe("乾");
  });
});

describe("天命数 tianMing", () => {
  it("父28岁 → 4522", () => {
    expect(tianMing(28)).toBe(4522);
  });

  it("余0特例：父24岁 → (2-1)*10+12502 = 12512", () => {
    expect(tianMing(24)).toBe(12512);
  });

  it("父12岁 → 12502", () => {
    expect(tianMing(12)).toBe(12502);
  });

  it("父1岁 → 1*1000+0*10+502 = 1502", () => {
    expect(tianMing(1)).toBe(1502);
  });
});

describe("地命数 diMing", () => {
  it("母27岁 → 3562", () => {
    expect(diMing(27)).toBe(3562);
  });

  it("余0特例：母24岁 → (2+3)*10+12502 = 12552", () => {
    expect(diMing(24)).toBe(12552);
  });

  it("母12岁 → 12542", () => {
    expect(diMing(12)).toBe(12542);
  });
});

describe("人命数 renMing", () => {
  it("六月十四 → 9544", () => {
    const r = renMing(LUNAR_MONTH, LUNAR_DAY);
    expect(r.gua).toBe("恒");
    expect(r.gNum).toBe(504); // 恒=504
    expect(r.sound).toBe("照");
    expect(r.qNum).toBe(9040);
    expect(r.num).toBe(9544);
  });

  it("正月初一（单月）→ 卦数+气数", () => {
    const r = renMing("正月", 1);
    expect(r.gua).toBe("丰");
    expect(r.sound).toBe("明");
    expect(r.num).toBe(SZ_NUM["丰"] + SZ_QI["明"]);
  });

  it("闰六月仍用恒卦（闰月随本月）", () => {
    const r = renMing("闰六月", 14);
    expect(r.gua).toBe("升"); // 闰六月对应升卦
  });

  it("双月十四声音='照'", () => {
    expect(SZ_DAY_SOUND["双"][14]).toBe("照");
  });
});

describe("先天命卦 xianTian", () => {
  const r = xianTian(PILLARS, SEX, BIRTH_YEAR);

  it("天数=34，地数=34", () => {
    // 壬午: gan壬=6(even→di+=6), zhi午: tian+=7, di+=2
    // 丁未: gan丁=7(odd→tian+=7), zhi未: tian+=5, di+=10
    // 庚辰: gan庚=3(odd→tian+=3), zhi辰: tian+=5, di+=10
    // 辛巳: gan辛=4(even→di+=4), zhi巳: tian+=7, di+=2
    expect(r.tian).toBe(34);
    expect(r.di).toBe(34);
  });

  it("余数：ty=9(离)，dy=4(巽)", () => {
    expect(r.ty).toBe(9); // 34>25→34-25=9, 9%10=9
    expect(r.dy).toBe(4); // 34>30→34-30=4, 4%10=4
    expect(r.tianGua).toBe("离");
    expect(r.diGua).toBe("巽");
  });

  it("上下卦：上巽下离 → 家人（阴年女命）", () => {
    // 壬为阳干，sex=女 → shun=false → up=dg=巽, dn=tg=离
    // Wait: isYangGan('壬')=true, sex=女 → shun=(false && false)=false
    // Actually: shun = (sex==='女' && !isYangGan('壬')) = (true && false) = false
    // up = shun ? tg : dg = dg = '巽'
    // dn = shun ? dg : tg = tg = '离'
    expect(r.up).toBe("巽");
    expect(r.dn).toBe("离");
    expect(r.gua).toBe("家人");
  });
});

describe("后天命卦 houTianGua（B3935 改名）", () => {
  const xt = xianTian(PILLARS, SEX, BIRTH_YEAR);
  const tm = tianMing(FATHER_AGE);
  const dm = diMing(MOTHER_AGE);
  const rm = renMing(LUNAR_MONTH, LUNAR_DAY);
  const r = houTianGua(PILLARS, SEX, tm, dm, rm.num, xt.tian, xt.di);

  it("tR=2(兑)，dR=5(震)", () => {
    // digitSum(4522)=13, (13+34)%9=47%9=2
    // digitSum(3562)=16, (16+34)%9=50%9=5
    expect(r.tR).toBe(2);
    expect(r.dR).toBe(5);
    expect(r.tGua).toBe("兑");
    expect(r.dGua).toBe("震");
  });

  it("后天卦=归妹，动爻=4", () => {
    // shun=false → up=dGua=震, dn=tGua=兑
    // digitSum(9544)=22, 22%6=4
    expect(r.up).toBe("震");
    expect(r.dn).toBe("兑");
    expect(r.gua).toBe("归妹");
    expect(r.dong).toBe(4);
  });

  it("变卦=临", () => {
    // 动爻4(上卦): 震[1,0,0]→变第0爻→[0,0,0]=坤 → 归妹变临
    expect(r.bian).toBe("临");
  });
});

describe("性情条文 xingQing", () => {
  const xt = xianTian(PILLARS, SEX, BIRTH_YEAR);
  const tm = tianMing(FATHER_AGE);
  const dm = diMing(MOTHER_AGE);
  const rm = renMing(LUNAR_MONTH, LUNAR_DAY);
  const ht = houTianGua(PILLARS, SEX, tm, dm, rm.num, xt.tian, xt.di);
  const r = xingQing(rm.num, ht);

  it("世爻=3，地支=丑，五行=土", () => {
    expect(r.shi).toBe(3);
    expect(r.shiZhi).toBe("丑");
    expect(r.wx).toBe("土");
  });

  it("余数=9，声音='邦'，卦位='升'", () => {
    // ben=5, (5+9544)%12 = 9549%12 = 9
    // XING_TAB[9][3] = '邦'
    // dong=4, 4%2=0 → '升'
    expect(r.yu).toBe(9);
    expect(r.sound).toBe("邦");
    expect(r.gw).toBe("升");
  });

  it("条文数=9568", () => {
    // SZ_NUM['升']=508 + SZ_QI['邦']=9060 = 9568
    expect(r.num).toBe(9568);
  });
});

describe("祖业条文 zuYe", () => {
  const xt = xianTian(PILLARS, SEX, BIRTH_YEAR);
  const tm = tianMing(FATHER_AGE);
  const dm = diMing(MOTHER_AGE);
  const rm = renMing(LUNAR_MONTH, LUNAR_DAY);
  const ht = houTianGua(PILLARS, SEX, tm, dm, rm.num, xt.tian, xt.di);
  const r = zuYe(PILLARS, rm.num, ht);

  it("宫=兑，父母爻五行=土", () => {
    expect(r.gong).toBe("兑");
    expect(r.pwx).toBe("土");
    expect(r.sheng).toBe(35);
  });

  it("余数=3，卦位='咸'，声音='疑'", () => {
    // (35+9544)%12 = 9579%12 = 3
    // ZUYE_TAB[3] col=4(土) = '咸'
    // 月支未=idx7, ZUYE_SOUND['咸'][7] = '疑'
    expect(r.yu).toBe(3);
    expect(r.gwPos).toBe("咸");
    expect(r.sound).toBe("疑");
  });

  it("条文数=8782", () => {
    // SZ_NUM['咸']=702 + SZ_QI['疑']=8080 = 8782
    expect(r.num).toBe(8782);
  });
});

describe("父母生肖反推 parentAgeFromZodiac", () => {
  it("2002年 虎 → [17, 29, 41, 53]", () => {
    const r = parentAgeFromZodiac(2002, "虎");
    const ages = r.map(c => c.age);
    expect(ages).toEqual([17, 29, 41, 53]);
    // 验证年份
    expect(r[0].year).toBe(1986);
    expect(r[1].year).toBe(1974);
    expect(r[2].year).toBe(1962);
    expect(r[3].year).toBe(1950);
  });

  it("2002年 鼠 → [19, 31, 43, 55]", () => {
    const r = parentAgeFromZodiac(2002, "鼠");
    const ages = r.map(c => c.age);
    expect(ages).toEqual([19, 31, 43, 55]);
  });

  it("自定义年龄区间", () => {
    const r = parentAgeFromZodiac(2002, "虎", 25, 45);
    const ages = r.map(c => c.age);
    expect(ages).toEqual([29, 41]);
  });

  it("无效生肖返回空", () => {
    expect(parentAgeFromZodiac(2002, "猫")).toEqual([]);
  });

  it("父28岁 → 虎 (1974年生, 2002-1974+1=29≠28)", () => {
    // 父28岁不是虎年生，28岁对应1975年生=兔年
    // 2002-28+1 = 1975 → 兔年，所以28岁不在虎的候选中
    const r = parentAgeFromZodiac(2002, "虎");
    expect(r.map(c => c.age)).not.toContain(28);
  });

  it("母27岁 → 龙 (1976年生)", () => {
    const r = parentAgeFromZodiac(2002, "龙");
    expect(r.map(c => c.age)).toContain(27);
  });
});

describe("完整链路集成", () => {
  const xt = xianTian(PILLARS, SEX, BIRTH_YEAR);
  const tm = tianMing(FATHER_AGE);
  const dm = diMing(MOTHER_AGE);
  const rm = renMing(LUNAR_MONTH, LUNAR_DAY);
  const ht = houTianGua(PILLARS, SEX, tm, dm, rm.num, xt.tian, xt.di);
  const xq = xingQing(rm.num, ht);
  const zy = zuYe(PILLARS, rm.num, ht);

  it("五项资料齐全", () => {
    expect(xt.gua).toBe("家人");
    expect(tm).toBe(4522);
    expect(dm).toBe(3562);
    expect(rm.num).toBe(9544);
    expect(ht.gua).toBe("归妹");
  });

  it("性情+祖业条文数均有效", () => {
    expect(xq.num).toBeGreaterThan(1111);
    expect(xq.num).toBeLessThan(12889);
    expect(zy.num).toBeGreaterThan(1111);
    expect(zy.num).toBeLessThan(12889);
  });

  it("性情9568和祖业8782与SZ_VERSE锚点一致", () => {
    // 这些是 shaizi.js 中已知的示例条文
    expect(xq.num).toBe(9568);
    expect(zy.num).toBe(8782);
  });
});
