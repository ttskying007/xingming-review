/**
 * B1616 永久锁：神峰通考三论+金不换进 BaziPanel 主面板（渲染级）
 * 背景：B1602/B1606/B1609/B1611 接线后结果仅 explorer 键可查（显示遗漏域），
 * 本批将四结果渲染进 BaziPanel 主流程（ShenfengSanlunSection）。
 */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { ShenfengSanlunSection } from '../../src/components/panels/BaziPanel';

describe('B1616 神峰三论主面板渲染锁', () => {
  it('锁1 BaziPanel 源码含 ShenfengSanlunSection 定义与挂载', () => {
    const src = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8');
    expect(src).toContain('function ShenfengSanlunSection');
    expect(src).toContain('<ShenfengSanlunSection report={report} />');
    expect(src).toContain('shenfeng-sanlun-section');
  });

  it('锁2 四结果全空时不渲染', () => {
    const { container } = render(<ShenfengSanlunSection report={{}} as never />);
    expect(container.querySelector('[data-testid="shenfeng-sanlun-section"]')).toBeNull();
  });

  it('锁3 有身弱论命中数据时渲染区块与判据行', () => {
    const report = {
      shenruoResult: {
        rules: [{ id: '癸无根巳月', hit: true, verdict: '火乡贵', reason: '条件命中', citation: '原文' }],
        citations: ['原文'],
        ruleBasis: '神峰通考·身弱论',
      },
    };
    render(<ShenfengSanlunSection report={report as never} />);
    const sec = screen.getByTestId('shenfeng-sanlun-section');
    expect(sec.textContent).toContain('身弱论（神峰通考）');
    expect(sec.textContent).toContain('火乡贵');
  });

  it('锁5 金不换 yunWarning 进主面板（B1618）', () => {
    const report = {
      jinbuhuanResult: {
        rules: [{ id: '甲月子提', hit: true, direction: '逆', yunWarning: '忌运支午（午未相逢总徒劳）', verdict: 'v', reason: 'r', citation: 'c' }],
        citations: ['c'],
        ruleBasis: '神峰通考·金不换骨髓歌断',
        coverageNote: '全覆盖',
      },
    };
    render(<ShenfengSanlunSection report={report as never} />);
    expect(screen.getByTestId('shenfeng-sanlun-section').textContent).toContain('忌运支午');
  });

  it('锁4 金不换方向注记渲染（喜逆行）', () => {
    const report = {
      jinbuhuanResult: {
        rules: [{ id: '癸月卯提', hit: true, direction: '逆', verdict: '卯月判语', reason: 'r', citation: 'c' }],
        citations: ['c'],
        ruleBasis: '神峰通考·金不换骨髓歌断',
        coverageNote: '全覆盖',
      },
    };
    render(<ShenfengSanlunSection report={report as never} />);
    expect(screen.getByTestId('shenfeng-sanlun-section').textContent).toContain('喜逆行');
  });
});
