/**
 * B3882 — 河洛：坐/向卦名缺省时，不许用默认洛书/先天数凑出「合数」加分
 *
 * 原写法：`BAGUA_LUOSHU[gua] ?? 1/9` + `BAGUA_XIANTIAN[gua] ?? 6/1`。
 * 缺卦时这对默认数会凑出「洛书合数 10/5/15」⇒ **+15**，或「先天差 0/4」⇒ **+10** —— 缺数据变成加分。
 * 现：任一卦未解析 ⇒ 跳过洛书合数与先天体用两段（不加不减），`details.guaResolved=false` 且 notes 写明。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yang/heluo.ts', 'utf8');

describe('B3882 河洛缺卦不判合数', () => {
  it('锁1：先取裸值并判 `guaResolved`；洛书段以它为前置', () => {
    expect(SRC).toContain('const sitGuaRaw = MOUNTAIN_TO_GUA[sitting];');
    expect(SRC).toContain('const guaResolved = !!sitGuaRaw && !!facGuaRaw;');
    expect(SRC).toContain('if (!guaResolved) {');
    expect(SRC).toContain('} else if (luoshuSum === 10 || luoshuSum === 5 || luoshuSum === 15) {');
  });

  it('锁2：先天体用段同样被守卫（不许在缺卦时 +10/−5）', () => {
    expect(SRC).toContain('} else if (xiantianDiff === 4 || xiantianDiff === 0) {');
    const i = SRC.indexOf('const xiantianDiff');
    const j = SRC.indexOf('} else if (xiantianDiff === 4', i);
    expect(SRC.slice(i, j)).toContain('if (!guaResolved)');
  });

  it('锁3：详情透出 `guaResolved`（面板/审计可据此提示）', () => {
    expect(SRC).toContain('guaResolved,');
    expect(SRC).toContain('false ⇒ 洛书合数/先天体用两段被跳过');
  });

  it('锁4：白名单新增 palaceDirections（宫号 1..9，机器核对）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain("palaceDirections: { domain: 'PALACE_9'");
  });
});
