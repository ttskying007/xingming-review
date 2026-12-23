/**
 * B1345 永久锁：阴宅向量场低频方向微扰动（对标矩阵阴宅 #12）。
 * 参考：用户三张参考图——向量场随时间轻微变化（呼吸感）。
 * 实现：qiArrow shader 内逐实例相位错开的低频幅摇（±0.12rad，周期≈15.7s），
 * 确定性无随机；方向主体仍为预计算最陡下降（B1199 口径不变）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ENGINE = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8').replace(/\r\n/g, '\n');

describe('B1345 向量场方向微扰动锁', () => {
  it('锁1 shader 注入：低频幅摇 ±0.12rad + 逐实例相位 + 确定性（无随机调用）', () => {
    expect(ENGINE).toContain('float qWob = 0.12 * sin(uQiTime * 0.4 + aPhase * 6.2832);');
    expect(ENGINE).toContain('transformed.xz = mat2(qCw, -qSw, qSw, qCw) * transformed.xz;');
    // 幅摇仅旋转不换方向场：注入点在流动位移之后（B1199 锁定行保持在前）
    const flowIdx = ENGINE.indexOf('transformed.x += qiPh - qiLoop * 0.5;');
    const wobIdx = ENGINE.indexOf('float qWob');
    expect(flowIdx).toBeGreaterThan(0);
    expect(wobIdx).toBeGreaterThan(flowIdx);
  });

  it('锁2 方向场主体不被破坏：预计算最陡下降仍为唯一方向源（幅摇无随机）', () => {
    expect(ENGINE).toContain('let bestDh = 0');
    // 幅摇相关行自身不得依赖随机源（逐行断言，避免全文正则误跨行匹配）
    const wobLines = ENGINE.split('\n').filter((l) => /qWob|qCw|qSw/.test(l));
    expect(wobLines.length).toBeGreaterThanOrEqual(4);
    expect(wobLines.some((l) => /random/i.test(l))).toBe(false);
  });
});
