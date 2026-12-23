/**
 * B1060 永久测试：B952 P2 收尾——紫微面板「飞星四化分析」块按 modeConfig 门控
 *
 * 事实链：ZiweiPanel 其余四个学派专属块（宫位飞星/自化/飞星盘/宫位互化）均按
 * modeConfig.* 门控，唯「飞星四化分析」块只看 isDeep——三合/ sihua 模式下
 * 飞星派专属层仍显示，与引擎 runner 的 useFlyingStar 门控口径不一致。
 * 依 B1048 先例（应用自身默认口径不一致 → 对齐修复）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1060 飞星块 mode 门控', () => {
  it('飞星四化分析块门控 = isDeep && modeConfig.useFlyingStar（含 B1060 注释）', () => {
    const s = read('src/components/panels/ZiweiPanel.tsx');
    expect(s).toContain('isDeep && modeConfig.useFlyingStar && flyingStarResult');
    expect(s).toContain('B1060：按 B952 P2 收尾');
  });

  it('模式配置口径不变：feixing=true / sanhe=false / sihua=true（useFlyingStar）', () => {
    const cfg = read('src/engine/ziwei/ziwei_mode_config.ts');
    // feixing（57 行区）true；sanhe（72 行区）false；sihua（87 行区）true
    const t = cfg.match(/useFlyingStar:\s*(true|false)/g) ?? [];
    expect(t).toEqual(['useFlyingStar: true', 'useFlyingStar: false', 'useFlyingStar: true']);
  });

  it('其余学派块门控未被波及（回归锚）', () => {
    const s = read('src/components/panels/ZiweiPanel.tsx');
    expect(s).toContain('isDeep && (modeConfig.usePalaceFlying || modeConfig.useZiHua)');
    expect(s).toContain('isDeep && modeConfig.useZiHua');
    expect(s).toContain('isDeep && modeConfig.usePalaceFlying');
    expect(s).toContain('isDeep && modeConfig.usePalaceTransform');
  });
});
