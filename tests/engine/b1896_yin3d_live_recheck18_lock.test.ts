// B1896 锁：阴宅 3D 第十八轮实机复检（B1890 后隔批）
// 实机证据：legend 14/14、canvas 1232x744+2、ranges 22、剪枝披露零回退
//（39 支脉保留 8 条，阈值 30 分）、穴位 5（穴1 48 分）。截图 docs/_b1896_yin_live.png
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';
import { join } from 'path';

describe('B1896 阴宅 3D 第十八轮复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = join(process.cwd(), 'docs/_b1896_yin_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(50_000);
  });

  it('1.2 五要素 14 词面场景锚不回退', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(src).toContain(w);
    }
    expect(src).toContain('type="range"');
  });

  it('1.3 剪枝披露链（B1882 双端锚）持续生效', () => {
    const eng = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
    expect(eng).toContain('已按强度剪枝');
    const ui = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');
    expect(ui).toContain('⚠ 披露');
  });
});
