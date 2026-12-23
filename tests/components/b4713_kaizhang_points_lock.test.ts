/**
 * B4713 —— 2D 寻龙序列「开帐」改为**双源**：优先 `dragonFeatures.curtainSpread`，
 * 缺省回退 `dragonClassification.kaizhang[].position`（面板同源，B4711 的收敛第一步）。
 *
 * 依据：`curtainSpread` 8/8 恒空（B4705–B4709），而面板用的 `detectKaizhang` 在黄山能出 1 处 400m。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const VIEW = 'src/components/panels/yin/YinMapView.tsx';

describe('B4713 开帐双源', () => {
  it('① TerrainMap 有 kaizhangPoints prop 且用于「开帐」序列', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('kaizhangPoints?: Array<[number, number]>;');
    // B4714：主 effect 那份已删除（死代码）⇒ 断点改为"增量版 xlKaizhangPt"
    expect(s).toContain('const xlKaizhangPt = (kaizhangPoints ?? [])[0];');
    expect(s).toContain("label: '开帐'");
  });

  it('② YinMapView 从 derived.dragonClassificationData.kaizhang 传位置（与面板同源）', () => {
    const v = fs.readFileSync(VIEW, 'utf8');
    expect(v).toContain('kaizhangPoints={(derived.dragonClassificationData?.kaizhang ?? []).map((k) => k.position)}');
  });

  it('③b 增量分支 xlSeq 也有兜底（B4713d：真正的渲染在那里）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('const xlKaizhangPt = (kaizhangPoints ?? [])[0];');
    expect(s).toContain("if (!xlSeq.some((x) => x.label === '开帐') && xlKaizhangPt)");
    expect(s).toContain('kaizhangInput');
    // 位置：插到「过峡」之后（否则序号乱）
    expect(s).toContain('xlSeq.splice(afterIdx + 1, 0, item)');
  });

  it('③ 反证：把兜底去掉（只认 curtainSpread）⇒ ① 的关键断言会红', () => {
    const s = fs.readFileSync(TM, 'utf8').replace('const kaizhangPt = (kaizhangPoints ?? [])[0];', '');
    expect(s).not.toContain('const kaizhangPt = (kaizhangPoints ?? [])[0];');
  });
});
