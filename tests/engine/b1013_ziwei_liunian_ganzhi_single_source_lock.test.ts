/**
 * B1013 永久测试：紫微**流年四层**自洽性 + 流年干支单一来源（B640 类改造）
 *
 * 审计（AGENTS「紫微流年四层」维度）：
 *   ① **流年命盘**：`calcLiunianMingGong(chart, gan, zhi)`；
 *   ② **大限化曜**：`calcDaxianFlyingStar` → `getPalaceGan(本命年干, 大限宫)` 推**宫干** → 宫干四化
 *      （飞星派口径；UI 标注为「大限四化（**宫干飞星落宫**）」⇒ **标注与实现一致** ✓）；
 *   ③ **流年化曜**：`sihuaTable[liunianGan]` ⇒ 由**流年干**驱动 ✓；
 *   ④ **流月**：流月命宫由流年层嵌入（`ziwei_monthly_event`）。
 *
 * **发现（双源）**：`getLiunianGanZhi`（流年干支＝生年干支＋虚岁−1）在 `ziwei_dayun_enhanced`
 *   与 `ziwei_dayun_report` **各有一份实现**（逻辑相同、常量引用不同：`TIANGAN_ARR` vs `TIANGAN`）
 *   ⇒ 已改为**单一实现**（report 导出、enhanced 引用）。
 *
 * 真实命例锚（B1010 案例 A）：1984 甲子年生，虚岁 27 → 干支索引 0+26 → **庚寅**，
 * 与真实 2010 年（庚寅）一致 ✓。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getLiunianGanZhi } from '../../src/engine/ziwei/ziwei_dayun_report.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const enhanced = read('src/engine/ziwei/ziwei_dayun_enhanced.ts');
const report = read('src/engine/ziwei/ziwei_dayun_report.ts');

describe('B1013 流年干支单一来源 + 四层自洽', () => {
  it('流年干支唯一实现（enhanced 不再自带副本）', () => {
    expect(enhanced).not.toContain('function getLiunianGanZhi');
    expect(report).toContain('export function getLiunianGanZhi');
    expect(enhanced).toContain('getLiunianGanZhi, // B1013：流年干支唯一实现');
    // 调用点仍使用该函数（行为不变）
    expect(enhanced).toContain('const { gan, zhi } = getLiunianGanZhi(');
  });

  it('口径：虚岁 1 = 出生年干支；逐年顺推（60 甲子回环）', () => {
    // 案例 A：1984 甲子
    expect(getLiunianGanZhi('甲', '子', 1)).toEqual({ gan: '甲', zhi: '子' });
    expect(getLiunianGanZhi('甲', '子', 2)).toEqual({ gan: '乙', zhi: '丑' });
    // 虚岁 27 → 庚寅（≡ 真实 2010 年）
    expect(getLiunianGanZhi('甲', '子', 27)).toEqual({ gan: '庚', zhi: '寅' });
    // 60 年后回环：虚岁 61 ≡ 虚岁 1
    expect(getLiunianGanZhi('甲', '子', 61)).toEqual(getLiunianGanZhi('甲', '子', 1));
    // 跨 60 甲子若干点抽样自洽（干序 %10、支序 %12）
    const TG = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (const age of [1, 5, 12, 33, 47, 60, 61, 100]) {
      const g = getLiunianGanZhi('甲', '子', age);
      expect(g.gan).toBe(TG[(0 + age - 1) % 10]);
      expect(g.zhi).toBe(DZ[(0 + age - 1) % 12]);
    }
  });

  it('层②大限化曜：宫干驱动（飞星派），且 UI 标注与实现一致（B962 类标注校验）', () => {
    const flying = read('src/engine/ziwei/ziwei_flying_star.ts');
    expect(flying).toContain('const palaceGan = getPalaceGan(yearGan, daxian.palace);');
    // B2646 勘误：B2554b 透传改造后签名带 version 参数（宫干驱动语义不变）——b1013 原断言片段过时假红
    expect(flying).toContain('const sihua = getSihuaFromGan(palaceGan, chart.sihuaVersion);');
    const tab = read('src/components/panels/ZiweiDayunTab.tsx');
    expect(tab).toContain('大限四化（宫干飞星落宫）'); // 标注如实
  });

  it('层③流年化曜：流年干驱动（非本命干、非大限干）', () => {
    expect(enhanced).toContain('const liunianSihua = getSihuaTable(chart.sihuaVersion)[liunianGan]');
    // 与 B949 版本化四化表一致（不得回退硬编码）
    // B3961：缺表项不再回退甲年（旧写法 `|| SIHUA_TABLE["甲"]` 会把流年四化全变成廉破武阳）
    expect(enhanced).toContain('sihuaTable[gan] ?? SIHUA_TABLE[gan] ?? { lu: \'\', quan: \'\', ke: \'\', ji: \'\' }');
    expect(enhanced).not.toContain('SIHUA_TABLE["甲"]');
  });

  it('层①/④：流年命宫与流月均由流年层驱动（词法可查）', () => {
    expect(enhanced).toContain('calcLiunianMingGong(chart, gan, zhi)');
    const monthly = read('src/engine/ziwei/ziwei_monthly_event.ts');
    expect(monthly).toContain('流月');
    expect(monthly).toContain('流年命宫');
  });
});
