/**
 * B4483 —— 面板"人生维度评分"三个维度永远取不到（键名对不上）+ 分数浮点泄漏
 *
 * 现场（真机报告）：引擎 `domainReports` 键是 事业/财运/学业/健康/夫妻/福德/父母/子女/兄弟/田宅/迁移/综合，
 * 而面板用「家庭/姻缘/财富」去查 ⇒ **三项恒 undefined**（界面永远"数据不足"，可数据是有的）；
 * 另外 `福德=97.39999999999999` 被原样渲染成"…分"。
 *
 * 处置：映射与展示规则抽成纯函数 `buildLifeDimensions()`（单一真源），面板只负责渲染：
 *  · 家庭 ← 父母/兄弟/田宅（依次回退）；姻缘 ← 夫妻；财富 ← 财运；
 *  · 分数**取整**；`rating === '证据不足'` 的占位 60 分**不给分**（显示"证据不足"而非"60分"）；
 *  · 未知键 ⇒ null（不编造）。
 *
 * 判据：①三个曾缺失的维度都能取到真实分；②取整（97.399… ⇒ 97）；③占位 60（证据不足）⇒ score null 且 rating 透出；
 * ④**反证**：引擎没有的展示名（如"姻缘"直接当键）不会误取；⑤回退链（家庭取 父母 → 缺则 兄弟 → 田宅）；
 * ⑥面板接线（用 `buildLifeDimensions`，且不再有旧 dimConfig 三键）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildLifeDimensions, LIFE_DIMENSION_MAP } from '../../src/components/panels/life_dimensions';

const PANEL = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');

const reports = {
  学业: { score: 75.4, rating: '小吉' },
  事业: { score: 58.4, rating: '平' },
  健康: { score: 53.5, rating: '平' },
  夫妻: { score: 100, rating: '大吉' },
  财运: { score: 80, rating: '大吉' },
  福德: { score: 97.39999999999999, rating: '大吉' },
  父母: { score: 60, rating: '证据不足' },
  兄弟: { score: 50, rating: '平' },
};

describe('B4483 人生维度映射与展示', () => {
  it('① 曾缺失的三维都能取到真实分（家庭/姻缘/财富）', () => {
    const dims = buildLifeDimensions(reports);
    const by = Object.fromEntries(dims.map((d) => [d.label, d]));
    expect(by['姻缘'].score).toBe(100);
    expect(by['姻缘'].sourceKey).toBe('夫妻');
    expect(by['财富'].score).toBe(80);
    expect(by['财富'].sourceKey).toBe('财运');
    // 家庭：父母是"证据不足"占位 ⇒ 回退不可用（见 ③），此处应为 null 而不是 60
    expect(by['家庭'].score).toBeNull();
    expect(by['家庭'].rating).toBe('证据不足');
  });

  it('② 分数取整（浮点不泄漏到 UI）', () => {
    const dims = buildLifeDimensions(reports);
    const by = Object.fromEntries(dims.map((d) => [d.label, d]));
    expect(by['学业'].score).toBe(75);
    expect(by['事业'].score).toBe(58);
    expect(by['健康'].score).toBe(54);
    expect(by['学业'].score).toBeTypeOf('number');
    expect(String(by['学业'].score)).not.toContain('.');
  });

  it('③ 占位 60（评级"证据不足"）不给分，只透出评级', () => {
    const dims = buildLifeDimensions({ 健康: { score: 60, rating: '证据不足' } });
    const health = dims.find((d) => d.label === '健康')!;
    expect(health.score).toBeNull();
    expect(health.rating).toBe('证据不足');
    // 真实 60 分（评级不是"证据不足"）要照常给分
    const real = buildLifeDimensions({ 健康: { score: 60, rating: '平' } }).find((d) => d.label === '健康')!;
    expect(real.score).toBe(60);
  });

  it('④ 反证：引擎没有的展示名不会误取；缺数据 ⇒ null', () => {
    const dims = buildLifeDimensions({ 姻缘: { score: 88, rating: '大吉' } } as never); // 错误键名
    expect(dims.find((d) => d.label === '姻缘')!.score).toBeNull();
    expect(dims.find((d) => d.label === '事业')!.score).toBeNull();
    expect(buildLifeDimensions(null).every((d) => d.score === null)).toBe(true);
  });

  it('⑤ 家庭回退链：父母缺失 ⇒ 兄弟 ⇒ 田宅', () => {
    expect(buildLifeDimensions({ 兄弟: { score: 50, rating: '平' } }).find((d) => d.label === '家庭')!.sourceKey).toBe('兄弟');
    expect(buildLifeDimensions({ 田宅: { score: 70, rating: '小吉' } }).find((d) => d.label === '家庭')!.score).toBe(70);
  });

  it('⑥ 面板接线（单一真源，不再有旧 dimConfig 三键）', () => {
    expect(LIFE_DIMENSION_MAP.map((d) => d.label)).toEqual(['家庭', '学业', '事业', '姻缘', '财富', '健康']);
    expect(PANEL).toContain('buildLifeDimensions(');
    expect(PANEL).not.toContain('{ key: "家庭", icon: "🏠" }');
    expect(PANEL).toContain('data-testid="life_dim_score"');
    expect(PANEL).toContain('data-testid="life_dim_missing"');
  });
});
