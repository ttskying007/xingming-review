/**
 * B1006 永久测试：紫微第八宫**命名统一为「交友」**（原三处不一致致提示永不命中）
 *
 * 由来（枚举/名称一致性审计）：同一宫位在仓内出现**三种写法**：
 *   · **交友**（引擎主流，约 90 处：palace_config / palace_flying / readings / zihua / monthly_event 等）
 *   · **仆役**（`ziwei_hepan.ts` 合盘 PALACE_NAMES，2 处）
 *   · **奴仆**（`ZiweiPanel.DOMAIN_HINTS` 键）
 * ⇒ `DOMAIN_HINTS[palace.name]` 以引擎产出的「交友」查表**永不命中**，交友宫提示回落为宫名
 *   （面板 1048/1096 行 `|| palace.name`）；合盘读出的宫名亦与其余模块不一致。
 *
 * 现口径：**「交友」为规范名**（引擎主流），另保留「仆役」「奴仆」为**兼容别名**
 * （《全书》旧称「奴仆宫」，非错误；但仓内须以规范名互操作）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1006 紫微第八宫命名统一（交友）', () => {
  it('合盘 PALACE_NAMES 第八位为「交友」且保留兼容别名 case', () => {
    const s = read('src/engine/ziwei/ziwei_hepan.ts');
    expect(s).toContain('"迁移", "交友", "官禄"');
    expect(s).not.toContain('"迁移", "仆役", "官禄"');
    expect(s).toContain('case "仆役": // 兼容别名（B1006）');
    expect(s).toContain('case "奴仆": // 兼容别名（《全书》旧称）');
    expect(s).toContain('case "交友": return "可托付合作，互为贵人";');
  });

  it('PALACE_NAMES 与引擎主流宫名逐位一致（十二宫）', () => {
    const s = read('src/engine/ziwei/ziwei_hepan.ts');
    const m = /const PALACE_NAMES = \[([^\]]+)\]/.exec(s)!;
    const names = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    expect(names).toEqual([
      '命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄',
      '迁移', '交友', '官禄', '田宅', '福德', '父母',
    ]);
  });

  it('紫微面板 DOMAIN_HINTS：规范键「交友」存在，兼容别名「奴仆/仆役」同值', () => {
    const s = read('src/components/panels/ZiweiPanel.tsx');
    const m = /const DOMAIN_HINTS: Record<string, string> = \{([\s\S]*?)\n\};/.exec(s)!;
    const body = m[1];
    const val = (key: string) => new RegExp('^\\s*' + key + ':\\s*"([^"]+)"', 'm').exec(body)?.[1];
    expect(val('交友'), '规范键交友应存在').toBeTruthy();
    expect(val('奴仆'), '兼容别名奴仆应同值').toBe(val('交友'));
    expect(val('仆役'), '兼容别名仆役应同值').toBe(val('交友'));
    // 查表处仍以 palace.name 直查（键已覆盖规范名，故可命中）
    expect(s).toContain('DOMAIN_HINTS[palace.name]');
  });

  it('仓内其余「仆役/奴仆」写法清零（引擎与组件）', () => {
    const files = [
      'src/engine/ziwei/ziwei_hepan.ts',
      'src/components/panels/ZiweiPanel.tsx',
      'src/components/panels/ZiweiDayunTab.tsx',
      'src/components/ziwei/ZiweiChartSVG.tsx',
      'src/engine/ziwei/ziwei_palace_config.ts',
      'src/engine/ziwei/ziwei_palace_flying.ts',
    ];
    for (const f of files) {
      const s = read(f);
      // 允许出现在注释/兼容 case 中，但**不得**再作为宫名数组/查表键的规范取值
      const arr = /PALACE_NAMES = \[([^\]]+)\]/.exec(s)?.[1] ?? '';
      expect(arr.includes('仆役') || arr.includes('奴仆'), `${f} 数组不得含旧名`).toBe(false);
    }
  });
});
