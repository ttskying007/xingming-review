/**
 * B957 永久测试：宫层显示面 ↔ 计分库 分歧**分类裁定锁**（防重复误判）
 *
 * 背景：B943–B954 期间用「全星种命中差扫描探针」反复比对宫层（`calculatePalaceShensha`）
 * 与计分库（`calcShensha`），多次出现**假阳性**（同名异系被判为缺陷：B947 天医两次误改、
 * B945 lib 无条目误报）。本批把所有残留分歧按**四类**裁定固化，使后续审计不再重复举证：
 *
 *   A. **同名异系**（两说各自成立，不混装 B628）——宫层「天德/月德」为**驾前系**
 *      （张果驾前神杀歌：天德位十=年支+9、月德位六=年支+5），lib 同名条为**月系**
 *      （`monthgan:tiande/yuede`，月支查）；宫层注记 B633/B635 在案。
 *   B. **用字差异/别名**（同星异名）——咸池↔桃花、劫杀↔劫煞、阳刃↔羊刃、
 *      孤辰↔孤辰入命、寡宿↔寡宿入命（B917 在案）；归一扫后两侧一致。
 *   C. **分面设计**（表面各自的星目集合，B917 结论）——宫层为宫位系（岁前十二神/张果星曜/
 *      月系/协纪岁神等，如 五虚/母仓/四相/五合/孤虚/五离/天厨），计分库为 301 库
 *      （含 戟锋杀/月空/岁德/太极贵人/地网/天罗/紫微/月厌/往亡/天仓/刑煞/的煞/文曲 等）。
 *   D. **降级策略差异（已登记）**——`custom:goushen/jiaoshen` 等**需 gender**（B764 诚实降级：
 *      未提供则不判），宫层未提供时按驾前默认（阳男阴女，B613 兼容）→ 仅「未传 gender」时
 *      可见差异；实际应用链始终传 gender，不影响产出。
 *
 * 本批另修：`shensha_calc` 头部注记陈旧/失实（alias=6→5、「跟随主神煞」与实际「不参与计算」
 * 矛盾、可算 133→173），已按实测校正。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculatePalaceShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const libOf = (over: Partial<Parameters<typeof calcShensha>[0]> = {}) =>
  calcShensha({
    yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
    dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
    ...over,
  } as Parameters<typeof calcShensha>[0]);

describe('B957 分歧分类裁定锁', () => {
  it('A 同名异系：宫层天德=年支+9 / 月德=年支+5（驾前系），lib 同名条为月支系', () => {
    // 子年 → 宫层天德在 酉(+9)、月德在 巳(+5)
    expect(calculatePalaceShensha('酉', '子', '午', '甲', '甲', '辰', '戌')).toContain('天德');
    expect(calculatePalaceShensha('巳', '子', '午', '甲', '甲', '辰', '戌')).toContain('月德');
    // lib 同名条 base 为月支（月系）
    for (const id of ['j003', 'j004']) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.base, `${id} base`).toBe('月支');
      expect(def.method.startsWith('monthgan:')).toBe(true);
    }
    // 宫层注记须在案（防未来被当作缺陷「对齐」）
    const src = read('src/engine/bazi/bazi_engine.ts');
    expect(src).toContain('同名');
  });

  it('B 用字差异：别名归一后两侧一致（咸池↔桃花、劫杀↔劫煞、阳刃↔羊刃）', () => {
    const pairs: Array<[string, string]> = [['咸池', '桃花'], ['劫杀', '劫煞'], ['阳刃', '羊刃']];
    for (const [palaceName, libName] of pairs) {
      let checked = 0;
      for (let yi = 0; yi < 10; yi++) {
        for (let di = 0; di < 10; di++) {
          const yearGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][yi];
          const dayGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][di];
          const yearZhi = BRANCHES[yi % 12], dayZhi = BRANCHES[(di + 3) % 12];
          for (const z of BRANCHES) {
            const palace = calculatePalaceShensha(z, yearZhi, dayZhi, dayGan, yearGan, '辰', '戌').includes(palaceName);
            const lib = libOf({ yearGan, yearZhi, dayGan, dayZhi, monthZhi: z })
              .some((r) => r.name === libName && r.trigger.includes('月柱'));
            expect(palace, `${palaceName}/${libName} ${yearGan}${yearZhi}/${dayGan}${dayZhi}/${z}`).toBe(lib);
            checked++;
          }
        }
      }
      expect(checked).toBe(1200);
    }
  });

  it('C 分面设计：宫位系与 301 库各自承载面不同（并含 na 桩对照）', () => {
    // 宫层星目（自源码提取，b917 同法）
    const src = read('src/engine/bazi/bazi_engine.ts');
    const palaceInv = new Set(
      [...src.slice(src.indexOf('export function calculatePalaceShensha('))
        .matchAll(/list\.push\("([^"]+)"\)/g)].map((m) => m[1]),
    );
    expect(palaceInv.size).toBe(128); // B998 龙德 129；B1262 鸣吠宫层废置 → 128

    // A 组：宫层承载（岁前/月系宫神）；其中部分在 301 库中为 na 桩（歌诀待补，宫层承载），
    // B968/B972 后 四相/天厨/五虚 已落表，na 桩仅余 孤虚
    const palaceOwned = ['五虚', '母仓', '四相', '五合', '孤虚', '五离', '天厨',
      '地雌', '孝服', '地丧', '斗标', '地耗', '贯索'];
    for (const n of palaceOwned) expect(palaceInv.has(n), `${n} 应在宫层`).toBe(true);
    // B968/B972/B987 更新：四相/天厨/五虚/孤虚 均已落表（custom）→ **该组 na 桩已清零**
    const naStub: string[] = [];
    for (const n of naStub) {
      const def = SHENSHA_LIB.find((d) => d.name === n);
      if (def) expect(def.method, `${n} 在 lib 中应为 na 桩（宫层承载）`).toBe('na');
    }

    // B 组：301 库承载而宫层无（分面；注意 月厌/往亡/天仓/三合 两侧皆有，不属此组）
    const libOwned = ['戟锋杀', '月空', '岁德', '太极贵人', '地网', '天罗', '紫微', '刑煞', '的煞', '文曲'];
    const libNames = new Set(SHENSHA_LIB.map((d) => d.name));
    for (const n of libOwned) {
      expect(libNames.has(n), `${n} 应在 lib`).toBe(true);
      expect(palaceInv.has(n), `${n} 不应在宫层（分面）`).toBe(false);
    }
    // 交叉项：两侧皆有的同名星（Base 可能不同，属 A/B/C 类之外单独裁定）
    for (const n of ['月厌', '往亡', '天仓', '三合']) {
      expect(libNames.has(n) && palaceInv.has(n), `${n} 应为两侧交叉项`).toBe(true);
    }
  });

  it('D 降级策略差异：lib 勾神需 gender（未传不判），宫层未传时按驾前默认', () => {
    const zhiGou = '卯'; // 甲子阳男：勾在卯（命前三辰）
    // lib：未传 gender → 不判
    const noGender = libOf({ yearZhi: '子', dayZhi: '子' });
    expect(noGender.some((r) => r.name === '勾神')).toBe(false);
    // lib：传 male → 判（甲子为阳年干 + 男 = 阳男）
    const withGender = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: zhiGou,
      dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌', gender: 'male',
    } as Parameters<typeof calcShensha>[0]);
    expect(withGender.some((r) => r.name === '勾神' && r.trigger.includes('月柱'))).toBe(true);
    // 宫层：未传 gender → 驾前默认（阳男阴女）仍判
    expect(calculatePalaceShensha(zhiGou, '子', '子', '甲', '甲', '辰', '戌')).toContain('勾神');
  });
});

describe('B957 lib 头部注记诚实化（数量与措辞）', () => {
  it('alias 条目不物化（行为锁）：主条命中而别名条不出现', () => {
    // 甲日干 → 禄神在寅；禄勋为 alias:禄神，不得单独出现
    const hits = libOf({ monthZhi: '寅', dayGan: '甲' });
    expect(hits.some((r) => r.name === '禄神' && r.trigger.includes('月柱'))).toBe(true);
    expect(hits.some((r) => r.name === '禄勋'), 'alias 条目不应物化').toBe(false);
  });

  it('注记数量与实测一致（total 362 / na 101 / alias 6（B2454 真值同步）', () => {
    const total = SHENSHA_LIB.length;
    const na = SHENSHA_LIB.filter((d) => d.method === 'na').length;
    const alias = SHENSHA_LIB.filter((d) => d.method.startsWith('alias:')).length;
    expect([total, na, alias]).toEqual([376, 101, 7]); // B2454 362 + B3009 ×2 + B3013 ×2 + B3017 ×4 + B3018 + B3020 + B3023 ×3 + B3028 隔角 ×1 = 376（alias 6+B3013 寡鹄=7）
    const src = read('src/engine/bazi/shensha_calc.ts');
    expect(src).toContain('alias=7 别名条目不单独计算（B1261：x048/x070/x085/x090 落表；B1262：j054 鸣吠对落表、j053 鸣吠勘正日表；B3013：m027 寡鹄煞=孤鸾别名；B3017：j074 旌德/j075 旌钺/x147 三公/x148 旌钺诛戮式落表；B3018：j076 魁星落表；B3020：j077 天喜神（四时系）落表）');
    expect(src).toContain('实际可算（非 na）=268 条');
    expect(src).not.toContain('alias=6 跟随主神煞');
    expect(src).not.toContain('实际可算 133 条');
  });
});
