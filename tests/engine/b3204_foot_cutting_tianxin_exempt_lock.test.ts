import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3204 锁：割脚水「天心水聚自然休」豁免（《地理古镜》穴前忌割脚水诀）
 * 语证 @147：平洋不患水淋头，割脚水来却自愁……离穴满寻不足虑，天心水聚自然休。
 * 实现：src/engine/fengshui/yin/index.ts passageEvidence 构建段——
 *   waterEntry.distance < 50 且非聚水局（extendedAnalysis.waterExtended.waterJu.ju !== '聚水局'）才推 foot_cutting_water。
 * 判据链：B3104 detectWaterJu 聚水局=面状水体 ≤1500m（「诸水融聚天心最为上格」FSLX_053）。
 */

const INDEX_SRC = readFileSync(
  join(__dirname, '../../src/engine/fengshui/yin/index.ts'),
  'utf-8',
);

describe('B3204 割脚水天心水聚豁免锁', () => {
  it('豁免判据：foot_cutting_water 推送须含聚水局天心严格义条件（B3208 收窄）', () => {
    // B3208 精判：宽松聚水局不豁，仅 tianxin===true（朝向扇区±45°=明堂正中）才豁
    expect(INDEX_SRC).toContain("_waterJuRes?.ju === '聚水局' && _waterJuRes?.tianxin === true");
    expect(INDEX_SRC).toContain("tf.waterEntry.distance < 50 && !tianxinGather) terrainFeatureList.push('foot_cutting_water')");
  });

  it('豁免判据含语证锚注（dili_gujing 穴前忌割脚水诀）', () => {
    expect(INDEX_SRC).toContain('B3204 豁免：《地理古镜》穴前忌割脚水诀');
    expect(INDEX_SRC).toContain('天心水聚自然休');
  });

  it('语料源文含割脚水诀八句（锁语证锚）', () => {
    const corpus = readFileSync(
      join(__dirname, '../../docs/gj/txt/dili_gujing.txt'),
      'utf-8',
    );
    expect(corpus).toContain('穴前忌割脚水诀');
    expect(corpus).toContain('离穴满寻不足虑，天心水聚自然休');
  });

  it('passages 条文库已收 dili_gujing 割脚水诀全文（1 处）', () => {
    const passage = readFileSync(
      join(__dirname, '../../src/engine/fengshui/passages/dili_gujing.ts'),
      'utf-8',
    );
    const hits = passage.split('穴前忌割脚水诀').length - 1;
    expect(hits).toBe(1);
    expect(passage).toContain('天心水聚自然休');
  });
});
