import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianSuiqianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2656 — 岁前凶曜扩展三星锁（B2655 差距①闭环：丧门/小耗入格+大耗文句升级）
 * 语证新增（《紫微斗数全书》）：
 *   L1361「天哭丧门流年莫遇，遇之实防破害」
 *   L1971 巨门入限诀「若遇丧门事不周，士庶逢之多惹讼」
 *   L7052「大小耗属火，小耗钱财，大耗退祖」
 * 诚实登记：晦气/贯索/天狗/吊客赋文段无逐字吉凶句（吊客仅 L7059 五行句），不入格不臆造。
 */

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function buildChart(hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(1990, 6, 14));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: '庚', yearZhi: '午', gender: 'female',
  });
}

describe('B2656 岁前凶曜扩展三星', () => {
  it('锁1：丧门引动两分支——无巨门「防破害」/巨门共宫「惹讼」级', () => {
    // 亥时盘命宫@亥武破（无巨门）：丧门=流年支+2=亥(idx11) → 流年支 idx9=酉
    const c1 = buildChart(7);
    const t1 = detectLiunianSuiqianTrigger('酉', c1);
    expect(t1.filter(t => t.includes('丧门入本命命宫')).length).toBe(1);
    expect(t1.filter(t => t.includes('丧门入本命命宫'))[0]).toContain('防破害');
    // B3278 演进：酉年另含白虎冲照+吊客三合照（命宫亥 rel=6/4），由 b3278 锁3 自管
    // 子时盘命宫@子巨门（探针实测 hour=6）：丧门=流年支+2=子 → 流年支 idx10=戌
    const c2 = buildChart(6);
    expect(c2.palaces[c2.mingGong].mainStars).toContain('巨门');
    const t2 = detectLiunianSuiqianTrigger('戌', c2);
    expect(t2.filter(t => t.includes('丧门入本命命宫')).length).toBe(1);
    expect(t2.filter(t => t.includes('丧门入本命命宫'))[0]).toContain('惹讼');
    expect(t2.filter(t => t.includes('丧门入本命命宫'))[0]).toContain('巨门');
  });

  it('锁2：小耗引动（L7052「小耗钱财」）+大耗文句升级（「退祖」）', () => {
    const c = buildChart(7); // 命宫@亥
    // 小耗 idx5：流年支+5=亥 → 流年支 idx6=午
    expect(detectLiunianSuiqianTrigger('午', c)[0]).toContain('小耗');
    expect(detectLiunianSuiqianTrigger('午', c)[0]).toContain('小耗钱财');
    // 大耗 idx6：流年支+6=亥 → 流年支 idx5=巳
    const d = detectLiunianSuiqianTrigger('巳', c)[0];
    expect(d).toContain('大耗');
    expect(d).toContain('退祖'); // B2656 文句升级
  });

  it('锁3：诚实登记——晦气/贯索/天狗不入格（返回不含其注记）；吊客仅限 B3278 冲合面', () => {
    const c = buildChart(7);
    // B3278 演进：吊客冲合照面已装（L7172 希夷诀语证「丧吊及白虎冲合」），但仅限
    //   冲照/三合照（rel=6/4/8）——同宫入格（rel=0）仍维持不入格（逐字吉凶句缺）。
    for (const z of ZHIS.split('')) {
      for (const t of detectLiunianSuiqianTrigger(z, c)) {
        expect(t.includes('晦气') || t.includes('贯索') || t.includes('天狗')).toBe(false);
        if (t.includes('吊客')) {
          expect(t).toContain('冲合照面'); // 吊客注记仅冲合族
        }
      }
    }
    // 同宫面：吊客与命宫同支年不产出任何吊客注记（命宫亥；吊客=流支+10=亥 → 流支=丑）
    const tChou = detectLiunianSuiqianTrigger('丑', c);
    expect(tChou.some(t => t.includes('吊客'))).toBe(false);
  });

  it('锁4：源码锚——B2656 三星语证逐字+诚实登记注释', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('天哭丧门流年莫遇，遇之实防破害');
    expect(src).toContain('若遇丧门事不周，士庶逢之多惹讼');
    expect(src).toContain('大小耗属火，小耗钱财');
    expect(src).toContain('晦气/贯索/天狗/吊客赋文段无逐字吉凶句');
    expect(src).toContain('B2656：岁前凶曜扩展三星');
  });
});
