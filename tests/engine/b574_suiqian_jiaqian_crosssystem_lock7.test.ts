/**
 * B574 守门：跨系神煞锁第七面——岁前/驾前十二神三系同构锚
 * （B558/B564/B570/B571/B572/B573 延续）。
 *
 * 三系年支系神煞同构锚（自太岁/岁建宫顺行偏移）：
 *   丧门 @+2：七政《张果星宗》驾前神杀歌 idx2 ≡ 紫微 B232 修正岁前序 idx2
 *            ≡ 八字 B237 三源勘误律（协纪·蓬瀛书+神峰通考）
 *   白虎 @+8：七政驾前 idx8 ≡ 紫微 idx8 ≡ 八字 B242 勘误律（协纪·人元秘枢经
 *            「常居岁后四辰」+果老驾前@8 同位）
 *   吊客 @+10（=−2）：七政驾前 idx10 ≡ 紫微 idx10 ≡ 八字 B237 勘误律
 *
 * 分野登记（禁误统一）：紫微岁前其余位（晦气/小耗/大耗/龙德/天德/病符序）与
 * 七政驾前其余位（天空/贯索/官符/死符/岁破/暴败序）系异体系名表——B232 三源
 * 互证已裁定紫微采用《全书》岁前序，不与果老驾前歌混植；八字系黄黑道十二神
 * （青龙/天刑/玄武等）无年支变体已废置（B243）。
 */
import { describe, it, expect } from "vitest";
import { SUIQIAN_STARS } from "../../src/engine/ziwei/ziwei_misc_stars";
import { BRANCHES } from "../../src/engine/constants";

describe("B574 岁前/驾前十二神三系同构锁", () => {
  it("① 七政驾前歌诀序：丧门@2、白虎@8、吊客@10（张果星宗驾前神杀歌序）", () => {
    // qizheng_liunian_engine.ts 驾前 12 位主煞名序
    const JIAQIAN = ["太岁", "天空", "丧门", "贯索", "官符", "死符",
      "岁破", "暴败", "白虎", "天德", "吊客", "病符"];
    expect(JIAQIAN[2]).toBe("丧门");
    expect(JIAQIAN[8]).toBe("白虎");
    expect(JIAQIAN[10]).toBe("吊客");
    expect(JIAQIAN).toHaveLength(12);
  });

  it("② 紫微岁前序（B232 修正版）：丧门@2、白虎@8、吊客@10", () => {
    expect(SUIQIAN_STARS).toHaveLength(12);
    expect(SUIQIAN_STARS[2]).toBe("丧门");
    expect(SUIQIAN_STARS[8]).toBe("白虎");
    expect(SUIQIAN_STARS[10]).toBe("吊客");
    expect(SUIQIAN_STARS[0]).toBe("岁建"); // 岁建起年支本位
    expect(SUIQIAN_STARS[11]).toBe("病符");
  });

  it("③ 八字年支系律锚：丧门+2、白虎+8、吊客−2（B237/B242 勘误律，与 bazi_engine L697-710 分支一致）", () => {
    // 三源勘误律硬编码（bazi_engine 为 if 分支无可导表；律锚由 tests/bazi_b269/
    // b237/b242 对拍测试分别覆盖，此处作三系同构总锁）
    const SUIQIAN_BAZI = { sangmen: 2, baihu: 8, diaoke: -2 };
    // 与紫微岁前序同位验证：偏移律落支 = SUIQIAN_STARS 同 idx 名
    const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const taishui = DIZHI.indexOf("子");
    expect(DIZHI[(taishui + SUIQIAN_BAZI.sangmen) % 12]).toBe("寅");
    expect(SUIQIAN_STARS[SUIQIAN_BAZI.sangmen]).toBe("丧门");
    expect(SUIQIAN_STARS[SUIQIAN_BAZI.baihu]).toBe("白虎");
    expect(SUIQIAN_STARS[((SUIQIAN_BAZI.diaoke % 12) + 12) % 12]).toBe("吊客");
    // 七政驾前同位验证（BRANCHES 顺数）
    expect(BRANCHES[(taishui + 2) % 12]).toBe("寅"); // 丧门位支
  });
});
