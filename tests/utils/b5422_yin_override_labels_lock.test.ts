/**
 * B5422 —— M3 形家人工标注键未登记中文，导出/面板直出 `kaizhangType`
 *
 * YinOverrideKey 含 wuxing/kaizhangType/gorgeType/peakForm（M3-T3.3），
 * 但 YIN_OVERRIDE_LABELS 没登记 ⇒ formatOverrideKey 回退原键，纸上出现英文。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatOverrideKey, YIN_OVERRIDE_LABELS } from '../../src/utils/yin_content_labels.ts';

describe('B5422 阴宅覆盖键中文名', () => {
  it('① 四个 M3 键都有中文名', () => {
    expect(formatOverrideKey('wuxing')).toBe('五星判形');
    expect(formatOverrideKey('kaizhangType')).toBe('开帐类型');
    expect(formatOverrideKey('gorgeType')).toBe('过峡类型');
    expect(formatOverrideKey('peakForm')).toBe('峰态');
  });

  it('② 已知键不回归', () => {
    expect(formatOverrideKey('facing')).toBe('朝向');
    expect(formatOverrideKey('sand:qinglong')).toBe('青龙砂');
  });

  /**
   * B5582 —— **防下一次**：B5422 当时只补了 4 个键，映射仍是 `Record<string, string>`，
   * 新增 `YinOverrideKey` 不会让任何东西报错，只会在运行时回退英文键名
   * （2D 地图 tooltip 与导出纸上直接出现 `kaizhangType` 这类串）。
   * 现在穷尽性交给编译器：`satisfies Record<YinOverrideKey, string>`；本锁再钉住三种情况。
   */
  it('③ 映射的穷尽性由编译器兜底（satisfies + 28 键全中文）', () => {
    const src = fs.readFileSync('src/utils/yin_content_labels.ts', 'utf8');
    expect(src).toContain('satisfies Record<YinOverrideKey, string>');
    const KEYS = [
      'xuePosition', 'facing', 'sitting', 'dragonVein', 'waterGate', 'waterEntry', 'waterExit',
      'mingTang', 'tableMountain', 'facingMountain', 'leShan', 'guiShan', 'rushouType', 'gorge',
      'xueStarShape', 'waterGateLock', 'wuxing', 'kaizhangType', 'gorgeType', 'peakForm',
      'sand:qinglong', 'sand:baihu', 'sand:zhuque', 'sand:xuanwu',
      'extSand:guanxing', 'extSand:guixing', 'extSand:qinxing', 'extSand:yaoxing',
    ] as const;
    // 类型层面 `satisfies` 已在 tsc；这里验"值真的是中文"，防有人填英文占位糊过去
    for (const k of KEYS) {
      const label = formatOverrideKey(k);
      expect(label, `${k} 缺中文名`).not.toBe(k);
      expect(/[\u4e00-\u9fff]/.test(label), `${k} 的标签不含中文：${label}`).toBe(true);
      expect(YIN_OVERRIDE_LABELS[k as keyof typeof YIN_OVERRIDE_LABELS]).toBe(label);
    }
  });

  it('④ 出口不再"回退英文键"（tooltip / 导出都走 formatOverrideKey）', () => {
    const draft = fs.readFileSync('src/components/panels/yin/YinOverrideDraftLayer.tsx', 'utf8');
    const controls = fs.readFileSync('src/components/panels/yin/ManualEditControls.tsx', 'utf8');
    // 旧写法：`OVERRIDE_KEY_LABELS[key] ?? key` —— 缺映射就直出英文
    expect(draft).not.toMatch(/OVERRIDE_KEY_LABELS\[key\]\s*\?\?\s*key/);
    expect(controls).not.toMatch(/OVERRIDE_KEY_LABELS\[k\]\s*\?\?\s*k/);
    expect(draft).toContain('formatOverrideKey(key)');
    expect(controls).toContain('formatOverrideKey(k)');
  });
});
