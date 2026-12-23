/**
 * B3658 锁：探针自己的"量不到"必须能让探针失败
 *
 * 三批连败（B3654 八宅恒 null 静默通过 / B3655 转义坑 / B3656 同类 3 处）的共同点：
 * **采集为空，脚本照常打印，人以为跑过了**。
 * 本批给探针一个极小报告器 `scripts/lib/probe_assert.mjs`：把关键指标登记为 required，
 * `finish()` 时缺失/越界 → `PROBE_ASSERT fail` + **退出码 1**。
 *
 * 锁的形状：①纯函数行为（缺失/空对象/空数组/NaN 都要判缺失；min/max 生效；optional 不失败）；
 * ②两个真实探针真的接上了（且 required 指标覆盖"稳定锚"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createProbeReport, isPresent } from '../../scripts/lib/probe_assert.mjs';

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** 假的 console + process，便于断言而不污染测试输出 */
const fakeIO = () => {
  const logs: string[] = [];
  const errors: string[] = [];
  const target = { exitCode: 0 };
  const log = { log: (m: string) => logs.push(m), error: (m: string) => errors.push(m) };
  return { logs, errors, target, log };
};

describe('B3658 探针自检报告器', () => {
  it('锁1：缺失判定——null/undefined/NaN/空数组/空对象都算"量不到"', () => {
    expect(isPresent(null)).toBe(false);
    expect(isPresent(undefined)).toBe(false);
    expect(isPresent(NaN)).toBe(false);
    expect(isPresent('')).toBe(false);
    expect(isPresent('   ')).toBe(false);
    expect(isPresent([])).toBe(false);
    expect(isPresent({ 生气: null, 天医: null })).toBe(false);
    // 正常值
    expect(isPresent(0)).toBe(true);          // 0 是合法值（不能当缺失）
    expect(isPresent('52/100')).toBe(true);
    expect(isPresent({ 生气: '+40' })).toBe(true);
  });

  it('锁2：required 缺失 → 报告 fail 且把退出码置 1（这就是"探针会红"）', () => {
    const io = fakeIO();
    const rep = createProbeReport('t', io.log);
    rep.metric('八宅八方位解析数', null, { required: true });
    rep.metric('页面错误', 0, { required: true, max: 0 });
    const ok = rep.finish(io.target);
    expect(ok).toBe(false);
    expect(io.target.exitCode).toBe(1);
    expect(io.logs.join(' ')).toContain('PROBE_ASSERT fail');
    expect(io.errors.join(' ')).toContain('required 指标缺失');
  });

  it('锁3：全都有值 → ok 且不改退出码；optional 缺失不影响结论', () => {
    const io = fakeIO();
    const rep = createProbeReport('t', io.log);
    rep.metric('qi', 8754, { required: true, min: 1 });
    rep.metric('exag', 2.5, { required: true, min: 0.1 });
    rep.metric('note字段', null);           // optional
    expect(rep.finish(io.target)).toBe(true);
    expect(io.target.exitCode).toBe(0);
    expect(io.logs.join(' ')).toContain('PROBE_ASSERT ok');
  });

  it('锁4：min/max 越界也算失败（防止"有值但明显不对"被放过）', () => {
    const io = fakeIO();
    const rep = createProbeReport('t', io.log);
    rep.metric('qi', 0, { required: true, min: 1 });
    rep.metric('pageerrors', 3, { required: true, max: 0 });
    expect(rep.finish(io.target)).toBe(false);
    expect(rep.failures().map((f) => f.label)).toEqual(['qi', 'pageerrors']);
    expect(io.target.exitCode).toBe(1);
  });

  it('锁5b（B3659）：B 系面板复检的另外三条探针也接上了，且断言与真实结构一致', () => {
    const views = read('scripts/probe_home_layout_views.mjs');
    expect(views).toContain("createProbeReport('home-layout-views')");
    // 平面图是 SVG/HTML（无 canvas）→ 断言必须是"≥4 有画布"，写 5 会假红
    expect(views).toContain("tabs.filter(([, v]) => Array.isArray(v?.cv) && v.cv.length > 0).length");
    expect(views).toContain('min: 4');
    const store = read('scripts/probe_store_layout_recheck.mjs');
    expect(store).toContain("createProbeReport('store-layout-recheck')");
    const sub = read('scripts/probe_store_subviews_recheck.mjs');
    expect(sub).toContain("createProbeReport('store-subviews-recheck')");
    expect(sub).toContain('780x480');   // 基线：双画布 780×480
  });

  it('锁5c（B3660）：迁坟复检探针也接上了，且断言是**内容级**（五维出数值/择日三阶段）', () => {
    const grave = read('scripts/probe_grave_relocation_recheck.mjs');
    expect(grave).toContain("from './lib/probe_assert.mjs'");
    expect(grave).toContain("createProbeReport('grave-relocation-recheck')");
    // 不只看标题在：五维要真出数值、择日要真出三阶段
    expect(grave).toContain('hasFiveDims');
    expect(grave).toContain('hasZeriStages');
    expect(grave).toContain("metric('五维出数值'");
    expect(grave).toContain("metric('择日三阶段(破土/起金/安葬)'");
  });

  it('锁5：两条主力探针真的接上了（且 required 覆盖稳定锚）', () => {
    const yin = read('scripts/probe_yin3d_3d_recheck.mjs');
    expect(yin).toContain("from './lib/probe_assert.mjs'");
    expect(yin).toContain("createProbeReport('yin3d-recheck')");
    for (const anchor of ['qiArrowCount', 'windArrowCount', 'exaggeration', 'hasDem']) {
      // 用字符串查找而不是拼正则（拼正则本身就是本轮的坑之一）
      const seg = yin.slice(yin.indexOf(`metric('${anchor}'`), yin.indexOf(`metric('${anchor}'`) + 120);
      expect(seg, `缺少 required 指标 ${anchor}`).toContain('required: true');
    }
    const home = read('scripts/probe_home_layout_recheck.mjs');
    expect(home).toContain("from './lib/probe_assert.mjs'");
    expect(home).toContain("createProbeReport('home-layout-recheck')");
    expect(home.indexOf(`metric('八宅八方位解析数'`)).toBeGreaterThan(-1);
    const homeSeg = home.slice(home.indexOf(`metric('八宅八方位解析数'`), home.indexOf(`metric('八宅八方位解析数'`) + 120);
    expect(homeSeg).toContain('min: 8');
  });
});
