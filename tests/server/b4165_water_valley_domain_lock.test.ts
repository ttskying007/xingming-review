/**
 * B4165 — 「DEM 推演水系应走谷底」判据**只在平原成立**
 *
 * B4164 实测（`scripts/audit_water_valley_alignment.mjs`，纯 node 侧算）：
 * | 地块 | terrain | dem_inferred 分位 |
 * |---|---|---|
 * | 太湖东岸（苏州） | hilly | **0.444**（不走谷底） |
 * | 江汉平原（荆州） | flat | **0.162**（走谷底） |
 *
 * ⇒ 判据的**适用域**是 flat。若把 hilly 的 0.444 当"算法失效"，会去改一个只在平原使用的规则。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TOOL = 'scripts/audit_water_valley_alignment.mjs';
const EVID = 'docs/evidence/_tmp_b4164_water_valley_summary.json';

describe('B4165 水系走谷底判据的适用域', () => {
  it('锁1：工具存在且按 source 分层输出', () => {
    expect(fs.existsSync(TOOL)).toBe(true);
    const src = fs.readFileSync(TOOL, 'utf8');
    expect(src).toContain('dem_inferred');
    expect(src).toContain('bySrc');
    expect(src).toContain('demInferredOk');
  });

  it('锁2：DEM 端点用 GET + query（不是 POST+body —— 首版 404 的根因）', () => {
    const src = fs.readFileSync(TOOL, 'utf8');
    expect(src).toContain('/api/dem/copernicus?');
    expect(src).toContain('new URLSearchParams(');
  });

  it('锁3（数据）：平原成立 / 丘陵不成立 —— 两条证据都在', () => {
    expect(fs.existsSync(EVID)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(EVID, 'utf8'));
    const flat = ev.results.find((r: any) => r.terrain === 'flat' && r.demInferred.n > 0);
    const hilly = ev.results.find((r: any) => r.terrain === 'hilly' && r.demInferred.n > 0);
    expect(flat, '需要一条 flat 样本').toBeTruthy();
    expect(hilly, '需要一条 hilly 样本').toBeTruthy();
    expect(flat.demInferred.meanPct).toBeLessThan(0.40);   // 平原：走谷底
    expect(hilly.demInferred.meanPct).toBeGreaterThan(0.40); // 丘陵：不走谷底
  });

  it('锁4：留痕写明"只在平原成立"与原因（汇流 vs 坡面流）', () => {
    const ev = JSON.parse(fs.readFileSync(EVID, 'utf8'));
    expect(ev.finding).toContain('只在平原成立');
    expect(ev.explanation).toContain('汇流');
    expect(ev.explanation).toContain('坡面');
  });
});
