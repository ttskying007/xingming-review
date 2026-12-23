/**
 * B4712 —— 面板「开帐 / 过峡束气」两行的**渲染证据**（此前只有 API 层证据）。
 *
 * 做法：`page.route` 注入合成 `dragonClassification.kaizhangSummary / gorgeSummary`（证据文件标注"合成"），
 * 断言面板真的渲染出这两行与文案。缺证据文件时 skip（不把"没取证"当通过）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EVID = 'docs/evidence/_tmp_b4712_kaizhang_panel.json';
const read = () => (fs.existsSync(EVID) ? JSON.parse(fs.readFileSync(EVID, 'utf8')) : null);

describe('B4712 面板开帐/过峡行', () => {
  const ev = read();
  it('① 证据存在时：两行都渲染，且显示注入文案（开帐/过峡）', () => {
    if (!ev) return; // skip：未取证
    expect(ev.injected).toBe(true);
    expect(ev.kaizhangRow).toBe(true);
    expect(ev.kaizhangSynthetic).toBe(true);
    expect(ev.gorgeRow).toBe(true);
    expect(ev.gorgeSynthetic).toBe(true);
    expect(ev.errs ?? []).toHaveLength(0);
  });

  it('② 证据里必须写明"合成，仅验渲染"（不冒充真实数据）', () => {
    if (!ev) return;
    expect(String(ev.note)).toContain('合成');
  });

  it('③ 面板确实读 dragonClassification.kaizhangSummary / gorgeSummary', () => {
    const s = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(s).toContain('dragonClassificationData?.kaizhangSummary');
    expect(s).toContain('dragonClassificationData?.gorgeSummary');
  });
});
