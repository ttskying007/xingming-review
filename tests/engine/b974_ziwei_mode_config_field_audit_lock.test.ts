/**
 * B974 永久测试：紫微 mode 配置「写而不读」字段登记（useBrightness）
 *
 * 审计（B958「写而不读开关」同型复查，覆盖紫微 side）：
 *   逐项核对 `ZIWEI_MODE_CONFIGS` 全部标志位的**消费方**，结果：
 *   · `useFlyingStar` / `usePalaceFlying` / `usePalaceTransform` / `useZiHua` / `usePatterns` /
 *     `useSanFangSiZheng` / `useJiazhao` / `sihuaLayers` —— 均有消费 ✓（runner 门控 / 组件）
 *   · **`useBrightness` 零消费** ✗ —— 亮度维度是否计分、计多少，实际**由
 *     `scoringWeights.brightness` 决定**（`ziwei_scoring` 按各维权重归一化加权：
 *     飞星 10 / 三合 25 / 四化 15）。两机制取值本已分叉（飞星盘 `useBrightness: false`
 *     而权重 10>0）→ 该标志为**历史遗留**。
 *
 * 处置（遵 B947 先例：不改既有已锁定口径）：**不删不改表值**（`b324` 锁定模式表内容），
 *   仅在类型定义处**诚实标注「非生效开关、读亮度门控请用权重」**，并以本测试固化该事实 ——
 *   避免后续维护者误以为关掉该标志即可禁用亮度维度。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZIWEI_MODE_CONFIGS } from '../../src/engine/ziwei/ziwei_mode_config.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

function collectSources(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${e}`;
    if (statSync(join(ROOT, rel)).isDirectory()) collectSources(rel, acc);
    else if (/\.tsx?$/.test(e)) acc.push(rel);
  }
  return acc;
}

/** 统计某字段在消费方（排除声明文件）的读取点数 */
function consumers(field: string): number {
  let n = 0;
  for (const f of collectSources('src')) {
    if (f.endsWith('ziwei_mode_config.ts')) continue;
    const s = read(f);
    n += (s.match(new RegExp('\\.' + field + '\\b', 'g')) ?? []).length;
  }
  return n;
}

describe('B974 紫微 mode 配置字段消费核对', () => {
  it('生效标志位均有消费方（防漏接线；usePatterns/useJiazhao/useSanFangSiZheng 已废弃改由权重控制）', () => {
    for (const f of ['useFlyingStar', 'usePalaceFlying', 'usePalaceTransform', 'useZiHua', 'sihuaLayers']) {
      expect(consumers(f), `${f} 应有消费方`).toBeGreaterThan(0);
    }
  });

  /**
   * B4473 迁移：夹照/三方四正改为**无条件产出论证**（此前默认飞星盘 `useJiazhao=false` ⇒ `ziweiJiazhao` 6/6 恒空），
   * 两个门控标志因此**零消费方**——与 `usePatterns`（B2464）同级登记。判据不删：
   * ①零消费方；②登记注记在案；③runner 无条件调用；④**计分仍由权重控制**（飞星盘 jiazhao=0）。
   */
  it('夹照/三方四正门控已废弃（B4473）：零消费方 + 登记在案 + 无条件产出 + 计分走权重', () => {
    for (const f of ['useJiazhao', 'useSanFangSiZheng']) {
      expect(consumers(f), `${f} 应无消费方（B4473 废弃登记）`).toBe(0);
    }
    const cfg = read('src/engine/ziwei/ziwei_mode_config.ts');
    expect(cfg).toContain('B4473 登记：已废弃门控');
    const runner = read('src/engine/runners/ziwei_runner.ts');
    expect(runner).toContain('result.ziweiJiazhao = analyzeAllJiazhao(ziweiChart)');
    expect(runner).toContain('只增论证、不改评分');
    expect(ZIWEI_MODE_CONFIGS.feixing.scoringWeights.jiazhao).toBe(0);
    expect(ZIWEI_MODE_CONFIGS.sanhe.scoringWeights.jiazhao).toBe(20);
  });

  it('usePatterns 已废弃门控（B2464：runner 格局检测无条件执行，b982 同口径）', () => {
    expect(consumers('usePatterns'), 'usePatterns 应无消费方（B2464 废弃登记）').toBe(0);
    const src = read('src/engine/ziwei/ziwei_mode_config.ts');
    expect(src).toContain('B2485 登记：已废弃门控');
    // B2464 语义在案：runner 无条件执行
    const runner = read('src/engine/runners/ziwei_runner.ts');
    expect(runner).toContain('B2464');
    expect(runner).toContain('detectZiweiPatterns(ziweiChart)');
  });

  it('useBrightness 为历史遗留（零消费）——已诚实登记，且亮度实际由 scoringWeights 控制', () => {
    expect(consumers('useBrightness'), 'useBrightness 应无消费方（已登记为遗留）').toBe(0);
    // 诚实标注在案
    const src = read('src/engine/ziwei/ziwei_mode_config.ts');
    expect(src).toContain('历史遗留字段，**非生效开关**');
    expect(src).toContain('scoringWeights.brightness');
    // 实际生效路径：ziwei_scoring 读权重并归一化
    const scoring = read('src/engine/ziwei/ziwei_scoring.ts');
    expect(scoring).toContain('modeConfig.scoringWeights');
    expect(scoring).toContain('w.brightness');
  });

  it('三模式权重含亮度维且取值与既定档位一致（b324 表值不动）', () => {
    expect(ZIWEI_MODE_CONFIGS.feixing.scoringWeights.brightness).toBe(10);
    expect(ZIWEI_MODE_CONFIGS.sanhe.scoringWeights.brightness).toBe(25);
    expect(ZIWEI_MODE_CONFIGS.sihua.scoringWeights.brightness).toBe(15);
    // 与遗留标志的分叉事实在案（飞星盘标志 false 而权重 10）
    expect(ZIWEI_MODE_CONFIGS.feixing.useBrightness).toBe(false);
  });
});
