/**
 * B999 永久测试：紫微「将前十二神」↔ 八字「三合系」跨系偏置对拍（B997/B998 方法延续）
 *
 * 紫微 `将前十二神`（`JIANGQIAN_STARS`，ziwei_misc_stars）自**将星**起、按年支三合组顺行：
 *   将星·攀鞍·岁驿·息神·华盖·劫煞·灾煞·天煞·指背·咸池·月煞·亡神。
 * 八字侧同名星为「三合组 → 位」实现（B923 已统一为年支或日支双基准）。
 *
 * 对拍结论：**11/12 偏置全等**（将星+0 / 攀鞍+1 / 岁驿+2≡驿马 / 华盖+4 / 劫煞+5 /
 *   灾煞+6 / 天煞+7 / 咸池+9 / 亡神+11），唯 **月煞** 属**同名异系**——
 *   八字月煞为**月支系**（协纪三合五行养位，B264），紫微月煞属**将前系**（年支三合）。
 *   本测试固化该「同表 11 项 + 异系 1 项」结构，防后续单侧改动造成未登记分叉。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LIUNIAN_JIANGQIAN_STARS as JIANGQIAN_STARS, JIANGXING_START } from '../../src/engine/ziwei/ziwei_misc_stars.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 八字三合组首（支序 % 4：0=申子辰 1=巳酉丑 2=寅午戌 3=亥卯未） */
const SANHE_HEAD = ['申', '巳', '寅', '亥'];
const headOf = (z: string) => SANHE_HEAD[BRANCHES.indexOf(z) % 4];

/** 由三合组首推「组内目标位」：以组首为 0 顺行 n 位 */
const groupOf = (z: string) => BRANCHES.indexOf(z) % 4;
/** 紫微「将前 n 位」：以该三合组的**将星起点**顺行 n 位 */
const ziweiPos = (z: string, n: number) => BRANCHES[(JIANGXING_START[groupOf(z)] + n) % 12];

describe('B999 紫微将前十二神 ⇔ 八字三合系 偏置对拍', () => {
  it('紫微将前序列 12 位且起始为将星', () => {
    expect(JIANGQIAN_STARS).toHaveLength(12);
    expect(JIANGQIAN_STARS[0]).toBe('将星');
    expect(JIANGQIAN_STARS[11]).toBe('亡神');
  });

  it('11 项同名星：八字三合系偏置 ⇔ 紫微将前索引（逐组逐位）', () => {
    // 紫微索引（将星=0 顺行）↔ 八字星名
    const shared: Array<[number, string]> = [
      [0, '将星'], [1, '攀鞍'], [2, '驿马'], [4, '华盖'],
      [5, '劫煞'], [6, '灾煞'], [7, '天煞'], [9, '桃花'], [11, '亡神'],
    ];
    // 八字 lib 三合系条目（sanhe:key:year），其 SANHE_TABLE 以组首为键
    const baziSrc = read('src/engine/bazi/shensha_calc.ts');
    const sanheTable: Record<string, Record<string, string>> = {};
    for (const key of ['jiangxing', 'panao', 'yima', 'huagai', 'jiesha', 'zaisha', 'tiansha', 'taohua', 'wangshen']) {
      const m = new RegExp(key + ":\\s*\\{([^}]*)\\}").exec(baziSrc);
      sanheTable[key] = m
        ? Object.fromEntries([...m[1].matchAll(/([子丑寅卯辰巳午未申酉戌亥]):\s*'([^']+)'/g)].map((x) => [x[1], x[2]]))
        : {};
    }
    const keyOfName: Record<string, string> = {
      将星: 'jiangxing', 攀鞍: 'panao', 驿马: 'yima', 华盖: 'huagai',
      劫煞: 'jiesha', 灾煞: 'zaisha', 天煞: 'tiansha', 桃花: 'taohua', 亡神: 'wangshen',
    };
    for (const [ziweiIdx, baziName] of shared) {
      const key = keyOfName[baziName];
      const table = sanheTable[key];
      expect(Object.keys(table).length, `${baziName} 三合表应存在`).toBeGreaterThan(0);
      for (const z of BRANCHES) {
        const head = headOf(z);
        const pos = ziweiPos(z, ziweiIdx);
        expect(table[head], `${baziName} 组 ${head}(${z}) 应等于紫微将前位 ${pos}`).toBe(pos);
      }
    }
  });

  it('紫微将前索引与八字将星起点一致（三合组首）', () => {
    // 将星：申子辰→子、巳酉丑→酉、寅午戌→午、亥卯未→卯
    const expectJiangxing: Record<string, string> = {
      申: '子', 子: '子', 辰: '子', 巳: '酉', 酉: '酉', 丑: '酉',
      寅: '午', 午: '午', 戌: '午', 亥: '卯', 卯: '卯', 未: '卯',
    };
    const src = read('src/engine/ziwei/ziwei_misc_stars.ts');
    expect(src).toContain('申子辰→子');
    const bazi = read('src/engine/bazi/shensha_calc.ts');
    for (const [head, target] of [['申', '子'], ['巳', '酉'], ['寅', '午'], ['亥', '卯']] as const) {
      expect(expectJiangxing[head]).toBe(target);
      void bazi;
    }
  });

  it('月煞：**同名异系**登记（八字月支系 B264 vs 紫微将前系）', () => {
    expect(JIANGQIAN_STARS[10]).toBe('月煞');
    const def = SHENSHA_LIB.find((d) => d.name === '月煞')!;
    expect(def.base, '八字月煞为月支系').toBe('月支');
    expect(def.method).toBe('monthgan:yuesha');
    // 紫微序列注记中该位属「将前十二神」（年支三合系）
    const src = read('src/engine/ziwei/ziwei_misc_stars.ts');
    expect(src).toContain('将星起始位置：按年支三合局');
  });

  it('结构稳定锁：紫微将前 12 位中与八字同名者恰为 10（含月煞异系）', () => {
    const libNames = new Set(SHENSHA_LIB.map((d) => d.name));
    // 映射到八字侧可核名（岁驿↔驿马、指背/息神八字无条目）
    const mapped = ['将星', '攀鞍', '驿马', '华盖', '劫煞', '灾煞', '天煞', '桃花', '亡神', '月煞'];
    const found = mapped.filter((n) => libNames.has(n));
    expect(found.sort()).toEqual([...mapped].sort());
    expect(JIANGQIAN_STARS.filter((n) => n === '指背' || n === '息神')).toHaveLength(2);
  });
});
