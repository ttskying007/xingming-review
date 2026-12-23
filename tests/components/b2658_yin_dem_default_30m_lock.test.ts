import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2658 — 阴宅 DEM 分辨率默认 30 米精细档锁（B2652 实机复检登记的体验缺陷闭环）
 *
 * 证据链：B2652 实机复检（90m 默认新点 198×198）→ dragonVeins=0/xuePoints=0（203m 有效
 * 分辨率寻龙层空）；30m 精细档 B2642 基线（401×398）→ dragonVeins=23/xuePoints=12 全要素。
 * 默认值缺陷=新用户开箱即 90m 档看到空寻龙层。B2658 改默认 90→30。
 * 诚实说明：30m 档 DEM 请求量 4.4x（401×398 vs 198×198），加载时间增加是精度取舍，非回归。
 */

describe('B2658 阴宅 DEM 默认分辨率 30 米', () => {
  it('锁1：FengshuiYinPanel resolution useState(30) 且带 B2652/B2658 证据注释', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiYinPanel.tsx'), 'utf-8');
    expect(src).toContain('const [resolution, setResolution] = useState(30)');
    expect(src).toContain('B2652 实机实测');
    expect(src).not.toContain('useState(90)');
  });

  it('锁2：YinToolbar 下拉仍保留 30/90/250 三档（用户可手动降档快速预览）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(src).toContain('<SelectItem value="30">30米 (精细)</SelectItem>');
    expect(src).toContain('<SelectItem value="90">90米 (标准)</SelectItem>');
    expect(src).toContain('<SelectItem value="250">250米 (快速)</SelectItem>');
  });
});
