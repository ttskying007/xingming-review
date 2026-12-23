/**
 * B1954 锁：阴宅 3D 第 29 轮实机复检（B1948 配方第 6 次复用 + 方法学修正定案）
 *
 * 本轮关键修正（防回归口径固化）：
 * 1. API 登录注入（xmsy_license_token/user + 公告 seen_ver 预置）替代不稳 UI 登录链；
 * 2. 视图按钮消歧：🌐 3D=简易地形（无五要素场景），五要素在 🐲 寻龙（viewMode 3d-dragon）；
 * 3. 选墓前点「标准 100×100」避免 HD 200×200 在 20km 范围 DEM 403/高耗时。
 *
 * 实机证据：docs/_b1954_yin_live.png（fiveOk=5/5、legend14=14/14、sliders=22、anim 三词）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1954 阴宅 3D 第 29 轮实机复检锁', () => {
  it('1.1 截图在盘且非空（>100KB 主景+图例带）', () => {
    expect(existsSync('docs/_b1954_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1954_yin_live.png').size).toBeGreaterThan(100000);
  });

  it('1.2 实机五词 5/5 与 legend14=14/14、sliders=22 口径在台账固化', () => {
    expect(ledger).toContain('B1954（五百零九');
    expect(ledger).toContain('fiveOk=5/5');
    expect(ledger).toContain('legend14=14/14 missing=[]');
    expect(ledger).toContain('sliders=22');
  });

  it('1.3 方法学修正（API 注入/公告预置/🌐3D 消歧/标准网格）在台账登记', () => {
    expect(ledger).toContain('API 登录 + addInitScript 注入');
    expect(ledger).toContain('xmsy_announcement_seen_ver');
    expect(ledger).toContain('无寻龙点穴场景');
    expect(ledger).toContain('3d-dragon');
    expect(ledger).toContain('标准 100×100');
  });

  it('1.4 五要素逐项对照在台账（连续第 29 轮零回退）', () => {
    expect(ledger).toContain('五要素逐项对照');
    expect(ledger).toContain('连续第 29 轮零回退');
  });

  it('1.5 诚实登记（既有渲染风格非回退 + P3 候选：crosscheck note 截断）', () => {
    expect(ledger).toContain('为**既有渲染风格**');
    expect(ledger).toContain('crosscheck note 3D 场景注入前截断');
    expect(ledger).toContain('TILE_OUTBOUND_PROXY_URL');
  });

  it('1.6 既有实机锁基线存续（B1948 第 28 轮）', () => {
    expect(existsSync('tests/engine/b1948_yin3d_live_recheck28_lock.test.ts')).toBe(true);
  });
});
