import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5007 —— **面板的"≈Nm/格"是估算，必须写明假设**（旧文案读起来像实测）
 *
 * 实测（秦始皇陵 10km 档 = 20km 跨度）：文案按 `span/256` 算 **78m**，
 * 真实 DEM 是 **198×198 ⇒ 101m**（粗 23%）。差在"瓦片档位"（上限 256，实际取 198），不是公式错。
 * ⇒ 数字本身可以留（分析前只有估算），但**不能让它看起来像实测**。
 */

const SRC = 'src/components/panels/yin/YinToolbar.tsx';

describe('B5007 工具栏分辨率估算的诚实标注', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① 两档文案都写明"按 … 估算"', () => {
    expect(s).toContain('按 ${spanKm}km 范围 ÷ 256 网格估算');
    expect(s).toContain('按 ${spanKm}km ÷ 256 估算');
  });

  it('② 粗档必须提醒"实测可能更粗"（78 vs 101 的差距要能解释）', () => {
    expect(s).toContain('实测可能更粗');
  });

  it('③ 反证：不许再出现把估算说成事实的旧写法', () => {
    expect(s.includes('（${spanKm}km 范围 ÷ 256 网格）')).toBe(false);
  });

  it('④ 引擎侧建议要指明"面板档位按跨度标注"（否则用户找不到"≤3km"这一档）', () => {
    const v = fs.readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf8');
    expect(v).toContain('面板档位按跨度标注');
  });
});
