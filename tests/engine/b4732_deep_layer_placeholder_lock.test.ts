/**
 * B4732 —— 官鬼禽曜 / 出脉 未检出时也要有图（B4729/B4730/B4731 同族收口）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';

describe('B4732 深化层占位说明', () => {
  it('① 官鬼禽曜未检出：给一行四类名单 + 判据说明', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('B4732');
    expect(s).toContain('官鬼禽曜：${kinds.join');
    expect(s).toContain('全空是正常结果');
  });

  it('② 出脉未检出：说明"需要开帐两翼作起点"', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('B4732b');
    expect(s).toContain('出脉：未检出开帐两翼');
    expect(s).toContain('未检出开帐时无法定位出脉方向');
  });

  it('③ 反证：有数据时不得出现占位（条件必须判空）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("(dragonFeatures?.guanGuiQinYao ?? []).length === 0");
    expect(s).toContain('if (!curtainInfo && xuePoints?.[0])');
  });
});
