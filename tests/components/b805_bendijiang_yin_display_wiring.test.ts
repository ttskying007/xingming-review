import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B805：本地姜峦头诀（E1.6）前端展示接线守门
 *
 * 背景：引擎 runYinExtendedAnalysis 产出 bendijiang 结构化结果（三畏忌/下砂进神/过峡结穴预测），
 * annotations 已入地图渲染，但 details 契约漏挂键+结果面板零消费——三层补齐后锁死：
 * 1. 引擎 details 契约含 bendijiang 键（yin/index.ts）
 * 2. useYinDerived 派生 bendijiangData 并返回
 * 3. YinResultsPanel 解构消费并渲染「本地姜峦头诀」卡
 */
function read(p: string): string {
  return readFileSync(resolve(import.meta.dirname, '../../', p), 'utf-8');
}

describe('B805 本地姜峦头诀前端接线锁', () => {
  it('引擎 details 契约挂载 bendijiang 键', () => {
    const src = read('src/engine/fengshui/yin/index.ts');
    expect(src).toMatch(/bendijiang:\s*extendedAnalysis\?\.bendijiang\s*\?\?\s*undefined/);
  });

  it('useYinDerived 派生 bendijiangData 并返回', () => {
    const src = read('src/components/panels/yin/useYinDerived.ts');
    expect(src).toMatch(/const bendijiangData = mainResult\?\.details\?\.bendijiang/);
    expect(src).toMatch(/bendijiangData,/); // 返回对象中包含
  });

  it('YinResultsPanel 解构+渲染「本地姜峦头诀」卡', () => {
    const src = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(src).toMatch(/bendijiangData/);
    expect(src).toContain('本地姜峦头诀');
    // 三畏忌 violated 项、下砂进神吉证、过峡结穴预测三类渲染
    expect(src).toContain('三畏忌');
    expect(src).toContain('下砂进神');
    expect(src).toContain('过峡结穴预测');
  });

  it('引擎接口含 sanwei.jinshen 与 gorgePredictions 契约字段', () => {
    const src = read('src/engine/fengshui/yin/bendijiang_luantou.ts');
    expect(src).toContain('export interface BendijiangResult');
    expect(src).toContain('sanwei: SanweiResult');
    expect(src).toContain('gorgePredictions: GorgeXuePrediction[]');
  });
});
