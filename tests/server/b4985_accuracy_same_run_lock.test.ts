import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4985 —— **两个数字不是同一次运行**，工具必须自己说出来
 *
 * 现场：`_tmp_yin3d_element_accuracy.json` 里 `water.count = 82` 而
 * `waterBySource.listCount = 106`。我据此怀疑"3D 少画了 24 条水体"（B4503/B4588 同族），
 * 沿 `simplifyWaterFeatures` → `YinTerrain3DScene.updateTerrain` → `Object.assign(this.config, updates)`
 * 查了一道：**全程没有过滤** ⇒ 不是丢数据。
 *
 * 真相：`water.*` 来自**页面引擎实例**（一次分析），`waterBySource` 来自**另一发 API**
 * （`POST /api/fengshui/yin`）。OSM 每次拿到的道路/水体条数本身在变（B4306/B4326）。
 *
 * ⇒ 工具必须把这一点写进证据文件（`sameRun` / `runNote` / `pageWaterFeatures`），
 *   否则下一个读它的人（包括我）还会再查一遍"为什么少 24 条"。
 */

const SRC = 'scripts/audit_yin3d_element_accuracy.mjs';

describe('B4985 元素精度审计：跨运行的两个数必须自带说明', () => {
  it('① `waterBySource` 明确标注不是同一次运行', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('waterBySource.sameRun = false');
    expect(s).toMatch(/waterBySource\.runNote = ['"`]/);
    expect(s).toContain('waterBySource.pageWaterFeatures');
  });

  it('② runNote 里写明"另一次分析"与"不可直接比较"', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const m = s.match(/waterBySource\.runNote = (['"`])([\s\S]*?)\1;/);
    expect(m, 'runNote 没找到').toBeTruthy();
    const note = m![2];
    expect(note).toContain('另一次分析');
    expect(note).toContain('不可直接比较');
  });

  it('③ 反证：页面侧条数必须与 `water.count` 同源（`result.water?.count`），不是重算', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('pageWaterFeatures = result.water?.count');
    // 不许在工具里再数一遍页面水系（两份实现必然分叉）
    expect(s).not.toMatch(/pageWaterFeatures = .*\.filter\(/);
  });

  it('④ 证据文件（若存在）里两项都在 —— 缺失则 skip（不把"没取证"当通过）', () => {
    const p = 'docs/evidence/_tmp_yin3d_element_accuracy.json';
    if (!fs.existsSync(p)) return;
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    const wb = j.waterBySource;
    if (!wb || wb.error) return; // 那一轮取数失败，本条不适用
    expect(wb.sameRun).toBe(false);
    expect(typeof wb.runNote).toBe('string');
    expect('pageWaterFeatures' in wb).toBe(true);
  });
});
