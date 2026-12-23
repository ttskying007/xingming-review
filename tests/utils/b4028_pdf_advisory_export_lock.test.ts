/**
 * B4028 — 四个古籍判据进**导出报告**（可见性第三面：2D 面板 / 3D / 导出）
 *
 * 缺口：B4019/B4020/B4022 接进报告与 2D 面板、B4027 接进 3D，但**导出报告**（交付物）里没有。
 * 本锁直接调用 `buildFengshuiPrintHTML`（纯字符串生成，不依赖 DOM）验证「形法旁证」块：
 * ① 四个判据都渲染；② 全部标注 advisory-only / 宜实地核验；③ 无数据时整块不出现（不编造）。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

function makeReport(details: Record<string, unknown>) {
  return {
    type: 'yin',
    results: [{ school: 'luantou', details }],
    overallScore: 76,
  } as never;
}

describe('B4028 导出报告「形法旁证」', () => {
  it('锁1：四项都在，且带 advisory 口径说明', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({
        waterConfluenceXue: { count: 22, points: [{ score: 69 }, { score: 65 }], note: '检出 22 处' },
        twoWatersEmbrace: { count: 11, items: [{ confidence: 0.72 }, { confidence: 0.61 }] },
        flatlandMound: { count: 8, points: [{ prominence: 3.24 }], demResolved: true },
        flatlandPitfalls: { count: 13, items: [{ type: '水流直冲', severity: 'high' }, { type: '低洼', severity: 'low' }] },
      }),
      'yin',
    );
    expect(html).toContain('形法旁证');
    expect(html).toContain('水交则龙止');
    expect(html).toContain('22 处交汇结穴候选');
    expect(html).toContain('69分');
    expect(html).toContain('两水夹一脊');
    expect(html).toContain('72%');
    expect(html).toContain('平中一突');
    expect(html).toContain('3.2m');
    expect(html).toContain('形法忌避');
    expect(html).toContain('水流直冲');
    expect(html).toContain('⚠');
    // advisory 口径必须写在报告里（客户看到的那份）
    expect(html).toContain('不参与评分');
    expect(html).toContain('实地须复核');
    // B4028b：hint 不过 `**` 剥离 ⇒ 正文里不许出现字面 `**`（会在 PDF 里看见）
    expect(html).not.toContain('**');
  });

  it('锁2（诚实化）：零命中也要写出来（“扫过但没有”是结论）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({
        waterConfluenceXue: { count: 0, note: '已扫描两两交汇，未见「交汇后方微隆」形态' },
        twoWatersEmbrace: { count: 0, note: '已扫描两两水系，未见平行夹脊形态' },
      }),
      'yin',
    );
    expect(html).toContain('形法旁证');
    expect(html).toContain('未见');
  });

  it('锁3（不编造）：四个字段全缺 ⇒ 整块不出现', () => {
    const html = buildFengshuiPrintHTML(makeReport({}), 'yin');
    expect(html).not.toContain('形法旁证');
  });

  it('锁4（DEM 精度不足要标注）：demResolved=false ⇒ 文案带“仅供参考”', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ flatlandMound: { count: 3, points: [{ prominence: 1.2 }], demResolved: false } }),
      'yin',
    );
    expect(html).toContain('DEM 精度不足，仅供参考');
  });
});

describe('B4032 导出补「数据可信度 / 水口关拦」', () => {
  it('锁1：降级说明进报告（合成地形/非strict 不许安静地当成真数据）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({
        veinDegradation: {
          level: 'fallback', realVeinCount: 0, syntheticOnly: true,  // 真实取值域 ok|degraded|fallback
          causes: ['DEM 为合成地形（上游不可达）', '非 strict 重试'],
          actions: ['改用 30m 高精度重跑', '人工校核主脉'],
        },
      }),
      'yin',
    );
    expect(html).toContain('数据可信度');
    expect(html).toContain('仅存合成参考脉');
    // 等级码不许直接印给客户（B4032b：`level` 是 ok|degraded|fallback，曾原样输出 'none'/'severe'）
    expect(html).toContain('兜底（仅参考脉）');
    // 非法/未知等级也不许把英文码原样印出去
    const unknown = buildFengshuiPrintHTML(makeReport({ veinDegradation: { level: 'severe', causes: [] } }), 'yin');
    expect(unknown).toContain('未标注');
    expect(unknown).not.toContain('severe');
    expect(html).toContain('合成地形');
    expect(html).toContain('人工校核主脉');
  });

  it('锁2：水口关拦进报告（三档文案 + 夹护高度）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ waterGateInfo: { isLocked: true, lockLevel: 'full', width: 62, leftHeight: 41, rightHeight: 38 } }),
      'yin',
    );
    expect(html).toContain('水口关拦');
    expect(html).toContain('全关（吉）');
    expect(html).toContain('62m');
    expect(html).toContain('宜实地核验');
  });

  it('锁3（不编造）：两字段都缺 ⇒ 两块都不出现', () => {
    const html = buildFengshuiPrintHTML(makeReport({}), 'yin');
    expect(html).not.toContain('数据可信度');
    expect(html).not.toContain('水口关拦');
  });

  it('锁4：正面样例里也不许漏出字面 `**`（hint/正文两条路径都查）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ veinDegradation: { level: 'severe', causes: ['x'], syntheticOnly: true } }),
      'yin',
    );
    expect(html).not.toContain('**');
  });
});

describe('B4033 导出补「数据边界」（诚实边界 B 档）', () => {
  it('锁1：OSM 缺失必须写进报告，且明说「非实测」', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ osmDegraded: true, osmDegradedDetail: 'Overpass 通道失败（HTTP 502）' }),
      'yin',
    );
    expect(html).toContain('数据边界');
    expect(html).toContain('OSM 实测数据缺失');
    expect(html).toContain('502');
    expect(html).toContain('非实测');
    expect(html).toContain('须实地核验');
  });

  it('锁2：卫星指数不可用要标注（水体/植被判据未参与）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ satelliteIndex: { available: false, lastReason: 'io.biodiversity.ro DNS 不可解析' } }),
      'yin',
    );
    expect(html).toContain('卫星指数');
    expect(html).toContain('不可用');
    expect(html).toContain('未参与');
  });

  it('锁3：卫星指数可用 ⇒ 明确写「已参与」（不是只写不可用）', () => {
    const html = buildFengshuiPrintHTML(makeReport({ satelliteIndex: { available: true } }), 'yin');
    expect(html).toContain('已参与');
  });

  it('锁4（不编造）：两字段都缺 ⇒ 该块不出现', () => {
    const html = buildFengshuiPrintHTML(makeReport({}), 'yin');
    expect(html).not.toContain('数据边界');
  });
});

describe('B4034 导出补「坐向与辅弼」（A 档客户结论）', () => {
  it('锁1：坐向一行（此前导出只有「向」）', () => {
    const html = buildFengshuiPrintHTML(makeReport({ sitting: '丑', facing: '未' }), 'yin');
    expect(html).toContain('坐向与辅弼');
    expect(html).toContain('坐丑 向未');
  });

  it('锁2：乐山/鬼山有无（含高度与距离）', () => {
    const report = {
      type: 'yin',
      results: [{ school: 'luantou', details: { sitting: '丑', facing: '未' } }],
      overallScore: 76,
    } as Record<string, unknown>;
    // bestPoints 走另一条取值路径（导出内部从 mainResult.details.bestPoints 取）
    (report.results as Array<{ details: Record<string, unknown> }>)[0].details.bestPoints = [
      { leShan: { found: true, height: 42, distance: 310 }, guiShan: { found: false } },
    ];
    const html = buildFengshuiPrintHTML(report as never, 'yin');
    expect(html).toContain('乐山：有（高 42m · 距 310m）');
    expect(html).toContain('鬼山：无');
  });

  it('锁3（不编造）：坐向与辅弼全缺 ⇒ 该块不出现', () => {
    const html = buildFengshuiPrintHTML(makeReport({}), 'yin');
    expect(html).not.toContain('坐向与辅弼');
  });

  it('锁4：只有坐向、无辅弼时也渲染（部分数据不阻塞）', () => {
    const html = buildFengshuiPrintHTML(makeReport({ facing: '未' }), 'yin');
    expect(html).toContain('坐向与辅弼');
    expect(html).toContain('向未');
    expect(html).toContain('未解析'); // 坐缺失要显式标"未解析"，不许静默留空
  });
});

describe('B4035 导出补「砂水裁断」（用引擎既有分档，不新造口径）', () => {
  it('锁1：水局一行（局名 + 裁断语 + 依据 + 天心严格义标注）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({
        waterExtended: {
          waterJu: {
            ju: '聚水局', tone: 'auspicious', confidence: 0.7, tianxin: true,
            verdict: '聚水局：水聚天心，主财禄',
            evidence: '面状水体 62% 落在朝向 ±45° 前扇区',
          },
        },
      }),
      'yin',
    );
    expect(html).toContain('砂水裁断');
    expect(html).toContain('水局：聚水局');
    expect(html).toContain('水聚天心');
    expect(html).toContain('天心严格义');
    expect(html).toContain('前扇区');
  });

  it('锁2：砂按引擎 tone 分组（吉/凶/中性），每档最多 3 条 + “另 N 项”', () => {
    const sands = [
      ...Array.from({ length: 5 }, (_, i) => ({ name: `吉砂${i}`, direction: '卯', tone: 'auspicious' })),
      { name: '凶砂A', direction: '申', tone: 'inauspicious' },
      { name: '待考X', tone: 'neutral' },
    ];
    const html = buildFengshuiPrintHTML(makeReport({ extendedSands: { sands } }), 'yin');
    expect(html).toContain('吉砂 5 项');
    expect(html).toContain('另 2 项');         // 5 项只列 3
    expect(html).toContain('凶砂 1 项');
    expect(html).toContain('中性/待考 1 项');
    // 不自己排序/打分：模板里不许出现 score/最强
    expect(html).not.toContain('最强');
  });

  it('锁3（不编造）：砂与水都缺 ⇒ 块不出现', () => {
    const html = buildFengshuiPrintHTML(makeReport({}), 'yin');
    expect(html).not.toContain('砂水裁断');
  });

  it('锁4：只有砂、无水局时也渲染（部分数据不阻塞）', () => {
    const html = buildFengshuiPrintHTML(makeReport({ extendedSands: { sands: [{ name: '案砂', tone: 'auspicious' }] } }), 'yin');
    expect(html).toContain('砂水裁断');
    expect(html).not.toContain('水局：');
  });
});

describe('B4043 导出「地形依据」+ 合成 DEM 标注', () => {
  it('锁1：合成 DEM 必须明说（否则读者会把分数当成对真实地形的判断）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ dem: { metadata: { synthetic: true, source: 'synthetic', warning: 'DEM 不可用，当前为合成地形' } } }),
      'yin',
    );
    expect(html).toContain('地形依据');
    expect(html).toContain('DEM 为合成地形');
    expect(html).toContain('合成地形');  // warning 原文被 escapeHtml + 截断，断言核心词即可
  });

  it('锁2：地形判据可核（中心区 stdDev + 阈值 + 分位）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ terrainRelief: { centerStdDev: 64.75, p50: 94.6, robustRelief: 218.9, samples: 10000, verdict: 'mountain' } }),
      'yin',
    );
    expect(html).toContain('地形依据');
    expect(html).toContain('64.8');
    expect(html).toContain('&gt;50 判山龙');
    // B5334：地形类型写中文（原锁押在英文枚举上）
    expect(html).toContain('山地');
    expect(html).not.toContain('mountain');
    expect(html).toContain('10000');
  });

  it('锁4（B4045b）：真实 DEM 要写明来源与分辨率（terrarium 19m vs open-meteo 90m 差一个档位）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ dem: { metadata: { source: 'terrarium', actualResolution: 19, validRate: 0.98 } } }),
      'yin',
    );
    expect(html).toContain('地形依据');
    expect(html).toContain('terrarium');
    expect(html).toContain('19m');
    expect(html).toContain('有效率 98%');
    expect(html).not.toContain('DEM 为合成地形');
  });

  it('锁3（不编造）：两者都缺 ⇒ 块不出现', () => {
    const html = buildFengshuiPrintHTML(makeReport({}), 'yin');
    expect(html).not.toContain('地形依据');
  });
});

describe('B4055 水口关拦：缺数据不许判"不关"', () => {
  it('锁1：宽度/夹护全 0 ⇒ 未判定（不写"不关（宜补）"）', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ waterGateInfo: { isLocked: false, lockLevel: 'none', width: 0, leftHeight: 0, rightHeight: 0 } }),
      'yin',
    );
    expect(html).toContain('水口关拦');
    expect(html).toContain('未判定');
    expect(html).toContain('不作吉凶裁断');
    expect(html).not.toContain('不关（宜补）');
  });

  it('锁2（不误伤）：有数据时仍给三档裁断', () => {
    const html = buildFengshuiPrintHTML(
      makeReport({ waterGateInfo: { isLocked: false, lockLevel: 'none', width: 62, leftHeight: 30, rightHeight: 28 } }),
      'yin',
    );
    expect(html).toContain('不关（宜补）');
    expect(html).toContain('62m');
    expect(html).not.toContain('不作吉凶裁断');
  });
});
