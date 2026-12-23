/**
 * B562 守门：流时飞星起例锚 + 九宫布向恒顺锁。
 *
 * 权威（《玉匣记·三元时白歌》，多源一致）：
 * 「四正上元起一九，四墓中元四六寻。四生下元为七三，冬后顺排夏后逆」
 * ——冬至后（阳遁）子时起星：四正日（子午卯酉）一白、四墓日（辰戌丑未）四绿、
 * 四生日（寅申巳亥）七赤，逐时辰顺行；夏至后（阴遁）九紫/六白/三碧逆行。
 *
 * 布宫方向：《协纪辨方书》「以入中宫之星为主而顺布於八宫」+ 多源
 * 「无论阳三元还是阴三元，入中飞星皆顺飞九宫」——阴阳遁差异仅在入中星
 * 序列顺/逆递变（日顺星逆），布宫恒顺（与年/月盘、bussha.flyStars 一致）。
 */
import { describe, it, expect } from "vitest";
import { getHourFlyingStar, flyStarsWithDun } from "../../src/engine/fengshui/yang/riri_feixing";

describe("B562 三元时白起例 + 布宫恒顺锚定锁", () => {
  it("① 阳遁（冬至后）三组起星：四正日子时一白、四墓日四绿、四生日七赤，逐时辰顺行", () => {
    expect(getHourFlyingStar('子', '子', 'yang')).toBe(1);
    expect(getHourFlyingStar('午', '子', 'yang')).toBe(1);
    expect(getHourFlyingStar('辰', '子', 'yang')).toBe(4);
    expect(getHourFlyingStar('未', '子', 'yang')).toBe(4);
    expect(getHourFlyingStar('寅', '子', 'yang')).toBe(7);
    expect(getHourFlyingStar('亥', '子', 'yang')).toBe(7);
    // 四正日子时起一白，丑时二黑…午时（idx 6）七赤
    expect(getHourFlyingStar('子', '午', 'yang')).toBe(7);
  });

  it("② 阴遁（夏至后）三组起星：九紫/六白/三碧，逐时辰逆行", () => {
    expect(getHourFlyingStar('子', '子', 'yin')).toBe(9);
    expect(getHourFlyingStar('辰', '子', 'yin')).toBe(6);
    expect(getHourFlyingStar('寅', '子', 'yin')).toBe(3);
    expect(getHourFlyingStar('子', '丑', 'yin')).toBe(8); // 9−1
    expect(getHourFlyingStar('子', '亥', 'yin')).toBe(7); // 9−11 → normalize → 7
  });

  it("③ 子日亥时阳遁 = 三碧（1+11 mod 9）", () => {
    expect(getHourFlyingStar('子', '亥', 'yang')).toBe(3);
  });

  it("④ 布宫恒顺：阴遁入中星不改变九宫递增方向（协纪顺布通例）", () => {
    const yang = flyStarsWithDun(5, 'yang');
    const yin = flyStarsWithDun(5, 'yin');
    expect(yin).toEqual(yang); // 布宫方向与遁无关
    expect(yin[8]).toBe(6);    // 乾=入中+1
    expect(yin[0]).toBe(4);    // 巽=入中−1（轨迹末位）
  });

  it("⑤ 九宫恒为 1-9 全排列（阴阳遁一致）", () => {
    for (const dun of ['yang', 'yin'] as const) {
      for (let c = 1; c <= 9; c++) {
        expect([...flyStarsWithDun(c, dun)].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      }
    }
  });
});
