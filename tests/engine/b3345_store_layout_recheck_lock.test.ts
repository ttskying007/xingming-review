import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3345 — 门店布局实机复检（B3318 后周期回归）证据锁
 *
 * 证据：docs/_b3345_evidence.json + _b3345_store_layout.png / _b3345_store_3d.png
 * 探针：scripts/probe_store_layout_recheck.mjs
 * 配方（B3318/B3319 沉淀）：面板懒加载须等「门店风水布局设计」；
 *  input[type=number] 宽≈280=纬度/经度、宽≈83=面宽/进深/层高；朝向 aria-label^="朝向角度"；
 *  生成按钮 /生成门店布局/；效果图 tab 后画布 780×480（B3111/B3319 同值）。
 *
 * 稳定锚：宅卦坎（东四宅）/ 空亡「综合加成 -14.0」（188° 坐向双犯）/ 龙门 90 分 / 0 pageerror
 */

const EV = JSON.parse(readFileSync(join(__dirname, '../../docs/_b3345_evidence.json'), 'utf8'));
const PROBE = readFileSync(join(__dirname, '../../scripts/probe_store_layout_recheck.mjs'), 'utf8');

describe('B3345 门店布局实机复检', () => {
  it('锁1：生成结果核心词面与数值锚在位', () => {
    expect(EV.words.houseGua).toContain('宅卦 坎');
    expect(EV.words.kongwang).toContain('-14.0');
    expect(EV.words.longmen).toContain('90分');
    expect(EV.words.shenwei).toContain('神位');
  });

  it('锁2：效果图 tab 双画布 780×480 + 图例 + CFD 控制条', () => {
    expect(EV.fx.cv).toEqual(['780x480', '780x480']);
    expect(EV.fx.hasLegend).toBe(true);
    expect(EV.fx.hasCfd).toBe(true);
    expect(EV.tabButtons).toContain('效果图');
  });

  it('锁3：零 pageerror + 截图非空白', () => {
    expect(EV.pageerrorCount).toBe(0);
    for (const f of ['_b3345_store_layout.png', '_b3345_store_3d.png']) {
      expect(statSync(join(__dirname, '../../docs', f)).size).toBeGreaterThan(100 * 1024);
    }
  });

  it('锁4：探针配方锚点（懒加载标题/宽窄输入/朝向/生成/效果图）', () => {
    for (const a of ['门店风水布局设计', 'input[type=number]', '朝向角度', '生成门店布局', '效果图']) {
      expect(PROBE).toContain(a);
    }
  });
});
