/** B2459 锁：紫微注记字段「runner 产出 → processor 组装 → 前端展示」断链修复
 *
 * 背景（台账 B2459（一千零一十四），A 方向·批算准确性/⑥数据完整性）：
 * - B1875（ziweiSanqiNotes）/B1877（ziweiCareerNotes）/B2447（ziweiXiaoshiNotes）/
 *   B2451（ziweiBaiziNotes）四批注记级实装均只完成 runner 接线
 *   （ziwei_runner.ts L56-60 产出），processor 解构与 report 组装、types.ts、
 *   前端渲染全部断链——引擎算了但用户永远看不到（「已实现」不成立的真缺口）。
 * - 本轮修复：
 *   ① processor.ts 解构补 4 字段 + report 组装注入；
 *   ② types.ts FullXMSYReport 补 4 可选字段声明；
 *   ③ ZiweiPanel「古籍断语」折叠段扩展 4 个注记子块（三奇/职业/小失/百字千金）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const PROC = readFileSync('src/engine/processor.ts', 'utf-8');
const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
const PANEL = readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf-8');
const RUNNER = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');

describe('B2459 紫微注记字段贯通链锁', () => {
  const FIELDS = ['ziweiSanqiNotes', 'ziweiCareerNotes', 'ziweiXiaoshiNotes', 'ziweiBaiziNotes'] as const;

  it('锁1 runner 产出在案（B1875/B1877/B2447/B2451 接线历史锚）', () => {
    expect(RUNNER).toContain('ziweiSanqiNotes?: ReturnType<typeof assessSanqiLuquanke>');
    expect(RUNNER).toContain('ziweiCareerNotes?: ReturnType<typeof assessCareerOracle>');
    expect(RUNNER).toContain('ziweiXiaoshiNotes?: ReturnType<typeof assessXiaoShiSanduan>');
    expect(RUNNER).toContain('ziweiBaiziNotes?: ReturnType<typeof assessBaiziQianjin>');
  });

  it('锁2 processor 解构 + report 组装贯通（本轮修复；B2757 放宽为演进等价——B2648/B2672 在解构尾续加 nvmingGusui/nanmingJue）', () => {
    expect(PROC).toContain('ziweiSanqiNotes, ziweiCareerNotes,');
    // B2459 语义锚：解构以 = ziweiR; 终止且含 B2459 注释（B2757：容忍解构列扩容）
    expect(PROC).toContain('ziweiXiaoshiNotes, ziweiBaiziNotes,');
    expect(PROC).toContain('} = ziweiR; // B2459');
    expect(PROC).toContain('// B2459');
    expect(PROC).toMatch(/ziweiSanqiNotes, ziweiCareerNotes,[\s\S]{0,80}ziweiXiaoshiNotes, ziweiBaiziNotes,/); // B3254 宽化：B2999 孤克杂断 ziweiGukeZaboNotes 插入中间（解构列扩容演进等价）
    expect(PROC).toContain('// B2459');
  });

  it('锁3 types.ts FullXMSYReport 四字段声明（本轮修复）', () => {
    expect(TYPES).toContain('ziweiSanqiNotes?: import("./ziwei/ziwei_sanqi_luquanke.ts").SanqiNote[]');
    expect(TYPES).toContain('ziweiCareerNotes?: import("./ziwei/ziwei_career_oracle.ts").CareerNote[]');
    expect(TYPES).toContain('ziweiXiaoshiNotes?: import("./ziwei/ziwei_xiaoshi_sanduan.ts").XiaoShiNote[]');
    expect(TYPES).toContain('ziweiBaiziNotes?: import("./ziwei/ziwei_baizi_qianjin.ts").BaiziNote[]');
  });

  it('锁4 ZiweiPanel 渲染出口四子块（本轮修复，古籍断语段内）', () => {
    expect(PANEL).toContain('三奇禄权科诸诀');
    expect(PANEL).toContain('职业断诀（商贾/术艺/僧道）');
    expect(PANEL).toContain('小失三段（定盘诀）');
    expect(PANEL).toContain('百字千金诀');
    for (const f of FIELDS) expect(PANEL).toContain(`report.${f}`);
  });

  it('锁5 字段真实产出冒烟（assess 函数夹具盘非空验证）', async () => {
    const { assessBaiziQianjin } = await import('../../src/engine/ziwei/ziwei_baizi_qianjin.ts');
    const { assessSanqiLuquanke } = await import('../../src/engine/ziwei/ziwei_sanqi_luquanke.ts');
    const { assessCareerOracle } = await import('../../src/engine/ziwei/ziwei_career_oracle.ts');
    const { assessXiaoShiSanduan } = await import('../../src/engine/ziwei/ziwei_xiaoshi_sanduan.ts');
    // 夹具盘（沿用 b2451 锁 mk() 口径）：命宫紫微+左辅 → 百字千金①触发；
    // 禄存/天魁/天钺 命宫会吉 → 覆盖面足够
    const mk = (main: string[], aux: string[] = [], sihua: Record<number, string[]> = {}) => ({
      mingGong: 0, shenGong: 0, wuxingJu: 2, nayin: '海中金', mingGanzhi: '甲子',
      palaces: Array.from({ length: 12 }, (_, i) => ({
        index: i, name: '', dizhi: '子丑寅卯辰巳午未申酉戌亥'[i],
        mainStars: i === 0 ? main : [], auxStars: i === 0 ? aux : [],
        shaStars: [], miscStars: [], brightness: {}, sihua: sihua[i] ?? [],
      })),
      sihua: { lu: '破军', quan: '巨门', ke: '太阴', ji: '贪狼' }, daxian: [], score: 0,
    } as never);
    const baizi = assessBaiziQianjin(mk(['紫微'], ['左辅', '禄存', '天魁', '天钺']));
    expect(Array.isArray(baizi)).toBe(true);
    expect(baizi.length).toBeGreaterThanOrEqual(1); // 百字千金①枢库坐命遇吉
    expect(Array.isArray(assessSanqiLuquanke(mk(['紫微'], [], { 0: ['化禄', '化权', '化科'] })))).toBe(true);
    expect(Array.isArray(assessCareerOracle(mk(['紫微'], [])))).toBe(true);
    expect(Array.isArray(assessXiaoShiSanduan(mk(['紫微'], []), '午'))).toBe(true);
  });
});
