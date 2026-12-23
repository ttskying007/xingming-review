/**
 * B4689 —— 2D「输入 vs 画出」配对：只有 `groupCounts`（画出几个）时，
 * "空层"分不清"没有数据"还是"没画"（3D 版 B4676 已证这条的重要性）。
 *
 * 真机（秦始皇陵）：`layerInputs {官鬼禽曜 0, 水口砂 1, 星峰 2, 三落 1, 七要 1, 出脉 0, 龙格 0}`
 * ⇒ 空组全部是**输入为 0**（合法），而不是绘制缺陷。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const PROBE = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B4689 深化层输入计数', () => {
  it('① renderDragonDeepFeatures 写出 layerInputs（7 个键）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const i = s.indexOf('w.__yin2dDebug.layerInputs = {');
    expect(i).toBeGreaterThan(0);
    const seg = s.slice(i, i + 700);
    for (const k of ['官鬼禽曜', '水口砂', '星峰', '三落', '七要', '出脉', '龙格']) {
      expect(seg).toContain(`${k}:`);
    }
  });

  it('② 探针读 layerInputs 并给"输入>0 而组为空"的判据', () => {
    const p = fs.readFileSync(PROBE, 'utf8');
    expect(p).toContain('layerInputs');
    expect(p).toContain('深化层输入/画出自洽');
    expect(p).toContain("n > 0 && (counts[k] ?? 0) === 0");
  });

  it('③ 反证：把判据改成"输入>0 即红"⇒ 有水口砂时必红（说明判据在用画出数）', () => {
    const counts: Record<string, number> = { 水口砂: 2 };
    const inputs: Record<string, number> = { 水口砂: 1 };
    const wrong = Object.entries(inputs).some(([, n]) => n > 0);
    const right = Object.entries(inputs).some(([k, n]) => n > 0 && (counts[k] ?? 0) === 0);
    expect(wrong).toBe(true);
    expect(right).toBe(false);
  });
});
