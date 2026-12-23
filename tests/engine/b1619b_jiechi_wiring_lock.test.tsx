/**
 * B1619b 永久锁：捷驰千里马赋接线链（runner→processor→types→explorer→主面板）
 */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { ShenfengSanlunSection } from '../../src/components/panels/BaziPanel';

describe('B1619b 捷驰千里马赋接线锁', () => {
  it('锁1 runner 调用块+perf 段（bazi捷驰千里马赋）', () => {
    const src = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(src).toContain('assessJiechiQianlima(baziChart)');
    expect(src).toContain('[perf] bazi捷驰千里马赋');
    expect(src).toContain('jiechiResult: null');
  });

  it('锁2 processor 透传 + types 可选字段 + explorer 键', () => {
    expect(readFileSync('src/engine/processor.ts', 'utf-8')).toContain('jiechiResult,');
    expect(readFileSync('src/engine/processor.ts', 'utf-8')).toContain('luoyiResult,');
    expect(readFileSync('src/engine/processor.ts', 'utf-8')).toContain('bingyuanResult,');
    expect(readFileSync('src/engine/processor.ts', 'utf-8')).toContain('daijiResult,');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('jiechiResult?: import("./bazi/bazi_jiechi_qianlima.ts").JiechiResult | null;');
    expect(readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8')).toContain("['jiechiResult', '捷驰千里马赋（神峰通考）']");
  });

  it('锁3 e2e：1905-03-15 癸日主→捷驰规则产出（丙丁冬月域不含癸→覆盖注记在场）', () => {
    const chart = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false);
    const result = runBazi(chart.baziChart ?? (chart as never), new Date('1905-03-15T08:00:00'), 'male', 116.4, 39.9);
    const r = (result as never as { jiechiResult?: { ruleBasis: string; coverageNote: string } }).jiechiResult;
    expect(r).toBeTruthy();
    expect(r!.ruleBasis).toBe('神峰通考·捷驰千里马赋');
    expect(r!.coverageNote).toContain('登记不判');
  });

  it('锁4 主面板渲染捷驰区块（极性注记）', () => {
    const report = {
      jiechiResult: {
        rules: [{ id: '丙丁冬月贵戊己', hit: true, polarity: '喜', verdict: 'v', reason: 'r', citation: 'c' }],
        citations: ['c'],
        ruleBasis: '神峰通考·捷驰千里马赋',
        coverageNote: 'n',
      },
    };
    render(<ShenfengSanlunSection report={report as never} />);
    expect(screen.getByTestId('shenfeng-sanlun-section').textContent).toContain('捷驰千里马赋');
    expect(screen.getByTestId('shenfeng-sanlun-section').textContent).toContain('·喜');
  });
});

describe('B1636 飘荡歌接线锁（runner→processor→types→explorer→panel 五环）', () => {
  const RUNNER = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
  const PROC = readFileSync('src/engine/processor.ts', 'utf-8');
  const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
  const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
  const PANEL = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8');
  it('环1 runner: import+接口+init+调用块+perf', () => {
    expect(RUNNER).toContain('import { assessPiaodangGe } from "../bazi/bazi_piaodang_ge.ts";');
    expect(RUNNER).toContain('piaodangResult: import("../bazi/bazi_piaodang_ge.ts").PiaodangResult | null;');
    expect(RUNNER).toContain('piaodangResult: null,');
    expect(RUNNER).toContain('result.piaodangResult = assessPiaodangGe(baziChart);');
    expect(RUNNER).toContain('perfStart("[perf] bazi飘荡歌")');
  });
  it('环2 processor: 解构+透传两处', () => {
    // B1637/B1640/B1642 同步
    expect(PROC).toContain('xingqiResult, piaodangResult, wuyinResult, nvmingResult, yuejianResult');
    expect(PROC).toContain('xingqiResult, piaodangResult, wuyinResult,');
  });
  it('环3 types 字段', () => {
    expect(TYPES).toContain('piaodangResult?: import("./bazi/bazi_piaodang_ge.ts").PiaodangResult | null;');
  });
  it('环4 explorer DEEP_FIELDS', () => {
    expect(EXPL).toContain("['piaodangResult', '飘荡歌迁居家业婚妾（神峰通考）']");
  });
  it('环5 panel 渲染块+空判', () => {
    // B1637/B1640/B1642 同步：空判行追加
    expect(PANEL).toContain('piaodangResult, wuyinResult, nvmingResult, yuejianResult');
    expect(PANEL).toContain("title: '飘荡歌迁居家业婚妾（神峰通考）'");
  });
});

describe('B1637 五阴歌接线锁（runner→processor→types→explorer→panel 五环）', () => {
  const RUNNER = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
  const PROC = readFileSync('src/engine/processor.ts', 'utf-8');
  const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
  const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
  const PANEL = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8');
  it('环1 runner: import+接口+init+调用块+perf', () => {
    expect(RUNNER).toContain('import { assessWuyinGe } from "../bazi/bazi_wuyin_ge.ts";');
    expect(RUNNER).toContain('wuyinResult: import("../bazi/bazi_wuyin_ge.ts").WuyinResult | null;');
    expect(RUNNER).toContain('wuyinResult: null,');
    expect(RUNNER).toContain('result.wuyinResult = assessWuyinGe(baziChart);');
    expect(RUNNER).toContain('perfStart("[perf] bazi五阴歌")');
  });
  it('环2 processor: 解构+透传两处', () => {
    // B1640/B1642 同步：解构行追加
    expect(PROC).toContain('piaodangResult, wuyinResult, nvmingResult, yuejianResult');
    expect(PROC).toContain('piaodangResult, wuyinResult, nvmingResult,');
  });
  it('环3 types 字段', () => {
    expect(TYPES).toContain('wuyinResult?: import("./bazi/bazi_wuyin_ge.ts").WuyinResult | null;');
  });
  it('环4 explorer DEEP_FIELDS', () => {
    expect(EXPL).toContain("['wuyinResult', '五阴歌福德秀气官禄名利（神峰通考）']");
  });
  it('环5 panel 渲染块+空判', () => {
    // B1640/B1642 同步：空判行追加
    expect(PANEL).toContain('wuyinResult, nvmingResult, yuejianResult');
    expect(PANEL).toContain("title: '五阴歌福德秀气官禄名利（神峰通考）'");
  });
});

describe('B1640 女命歌接线锁（runner→processor→types→explorer→panel 五环）', () => {
  const RUNNER = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
  const PROC = readFileSync('src/engine/processor.ts', 'utf-8');
  const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
  const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
  const PANEL = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8');
  it('环1 runner: import+接口+init+调用块+perf+gender 传参', () => {
    expect(RUNNER).toContain('import { assessNvmingGe } from "../bazi/bazi_nvming_ge.ts";');
    expect(RUNNER).toContain('nvmingResult: import("../bazi/bazi_nvming_ge.ts").NvmingResult | null;');
    expect(RUNNER).toContain('nvmingResult: null,');
    expect(RUNNER).toContain('result.nvmingResult = assessNvmingGe(baziChart, mappedGender);');
    expect(RUNNER).toContain('perfStart("[perf] bazi女命歌")');
  });
  it('环2 processor: 解构+透传两处', () => {
    // B1642 同步
    expect(PROC).toContain('wuyinResult, nvmingResult, yuejianResult');
    expect(PROC).toContain('wuyinResult, nvmingResult, yuejianResult,');
  });
  it('环3 types 字段', () => {
    expect(TYPES).toContain('nvmingResult?: import("./bazi/bazi_nvming_ge.ts").NvmingResult | null;');
  });
  it('环4 explorer DEEP_FIELDS', () => {
    expect(EXPL).toContain("['nvmingResult', '女命歌婚域桃花（神峰通考·仅女命）']");
  });
  it('环5 panel 渲染块+空判', () => {
    // B1642 同步
    expect(PANEL).toContain('nvmingResult, yuejianResult');
    expect(PANEL).toContain("title: '女命歌婚域桃花（神峰通考·仅女命）'");
  });
});

describe('B1642 月建生克歌接线锁（runner→processor→types→explorer→panel 五环）', () => {
  const RUNNER = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
  const PROC = readFileSync('src/engine/processor.ts', 'utf-8');
  const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
  const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
  const PANEL = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8');
  it('环1 runner: import+接口+init+调用块+perf', () => {
    expect(RUNNER).toContain('import { assessYuejianGe } from "../bazi/bazi_yuejian_ge.ts";');
    expect(RUNNER).toContain('yuejianResult: import("../bazi/bazi_yuejian_ge.ts").YuejianResult | null;');
    expect(RUNNER).toContain('yuejianResult: null,');
    expect(RUNNER).toContain('result.yuejianResult = assessYuejianGe(baziChart);');
    expect(RUNNER).toContain('perfStart("[perf] bazi月建生克歌")');
  });
  it('环2 processor: 解构+透传两处', () => {
    expect(PROC).toContain('nvmingResult, yuejianResult');
    expect(PROC).toContain('nvmingResult, yuejianResult,');
  });
  it('环3 types 字段', () => {
    expect(TYPES).toContain('yuejianResult?: import("./bazi/bazi_yuejian_ge.ts").YuejianResult | null;');
  });
  it('环4 explorer DEEP_FIELDS', () => {
    expect(EXPL).toContain("['yuejianResult', '月建生克歌命局级（神峰通考·运级仅登记）']");
  });
  it('环5 panel 渲染块+空判', () => {
    expect(PANEL).toContain('yuejianResult');
    expect(PANEL).toContain("title: '月建生克歌命局级（神峰通考·运级仅登记）'");
  });
});

describe('B1627 刑妻歌接线锁（runner→processor→types→explorer→panel 五环）', () => {
  const RUNNER = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
  const PROC = readFileSync('src/engine/processor.ts', 'utf-8');
  const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
  const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
  const PANEL = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8');
  it('环1 runner: import+接口+init+调用块+perf', () => {
    expect(RUNNER).toContain('import { assessXingqiGe } from "../bazi/bazi_xingqi_ge.ts";');
    expect(RUNNER).toContain('xingqiResult: import("../bazi/bazi_xingqi_ge.ts").XingqiResult | null;');
    expect(RUNNER).toContain('xingqiResult: null,');
    expect(RUNNER).toContain('result.xingqiResult = assessXingqiGe(baziChart);');
    expect(RUNNER).toContain('perfStart("[perf] bazi刑妻歌")');
  });
  it('环2 processor: 解构+透传两处', () => {
    // B1636/B1637 同步：解构行追加 piaodangResult+wuyinResult
    // B1636/B1637/B1640/B1642 同步
    expect(PROC).toContain('daijiResult, xingqiResult, piaodangResult, wuyinResult, nvmingResult, yuejianResult');
    expect(PROC).toContain('daijiResult, xingqiResult, piaodangResult, wuyinResult, nvmingResult, yuejianResult,');
  });
  it('环3 types 字段', () => {
    expect(TYPES).toContain('xingqiResult?: import("./bazi/bazi_xingqi_ge.ts").XingqiResult | null;');
  });
  it('环4 explorer DEEP_FIELDS', () => {
    expect(EXPL).toContain("['xingqiResult', '刑妻歌/克子歌婚偶子息（神峰通考）']");
  });
  it('环5 panel 渲染块+空判', () => {
    // B1636/B1637/B1640 同步：空判行追加
    // B1642 同步
    expect(PANEL).toContain('piaodangResult, wuyinResult, nvmingResult, yuejianResult');
    expect(PANEL).toContain('刑妻歌/克子歌婚偶子息（神峰通考）');
  });
});
