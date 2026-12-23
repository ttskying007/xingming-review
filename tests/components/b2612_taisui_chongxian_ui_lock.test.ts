/**
 * B2612 永久锁：太岁冲限前端直注（B2611 字段已产未显示→⑥模式闭环）
 *
 * 链路：qizheng_liunian_engine analyzeLiunianYear.taisuiChongxian（B2611）→
 *   QizhengLiunianPanel 流年详情卡「流曜过宫」块直注（冲限=rose/黄泉·鬼门记位=amber）。
 */
import { describe, it, expect } from 'vitest';

const PANEL = () => require('fs').readFileSync('src/components/visualizations/QizhengLiunianPanel.tsx', 'utf-8').replace(/\r\n/g, '\n');

describe('B2612 太岁冲限前端直注', () => {
  it('① 流年详情卡：taisuiChongxian 条件渲染+冲限 rose/记位 amber', () => {
    const p = PANEL();
    expect(p).toContain('B2612：太岁冲限注记直注');
    expect(p).toContain('selected.taisuiChongxian && (');
    expect(p).toContain('selected.taisuiChongxian.level === "冲限" ? "text-rose-400" : "text-amber-400"');
    expect(p).toContain('{selected.taisuiChongxian.note}');
  });
});

describe('B2614 余奴犯度前端直注', () => {
  it('① 流年详情卡：yunuFandu 条件渲染+rose 直注', () => {
    const p = PANEL();
    expect(p).toContain('B2614：余奴犯度注记直注');
    expect(p).toContain('selected.yunuFandu && (');
    expect(p).toContain('{selected.yunuFandu.note}');
  });
});

describe('B2619 杀星聚到前端直注', () => {
  it('① 流年详情卡：shaxingJudao 条件渲染+rose 直注', () => {
    const p = PANEL();
    expect(p).toContain('B2619：杀星聚到注记直注');
    expect(p).toContain('selected.shaxingJudao && (');
    expect(p).toContain('{selected.shaxingJudao.note}');
  });
});

describe('B2621 岁君赶杀前端直注', () => {
  it('① 流年详情卡：suijunGansha 条件渲染+daoxian 双色直注', () => {
    const p = PANEL();
    expect(p).toContain('B2621：岁君赶杀注记直注');
    expect(p).toContain('selected.suijunGansha && (');
    expect(p).toContain('{selected.suijunGansha.note}');
    expect(p).toContain('selected.suijunGansha.daoxian ? "text-rose-400 font-medium" : "text-amber-400"');
  });
});
