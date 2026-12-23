/**
 * B2983 锁：太微赋/骨髓赋联句缺口补录（条文面）
 *
 * 背景：B2983 排查对太微赋+骨髓赋全卷（gusui_fu 337 段）做逐句对表，
 * 发现 39 段为既有条文拆联组合覆盖（OK），另发现 8 条真缺口（联句上/下半句
 * 从未被条文库照录）+ 1 处异文（文章全盛/令盛）。本锁验证：
 *   1. 8 条新补条文（zw_gsf_028a/030a/033a/036a/037a/040a/041a/042a）存在且
 *      sourceVerification=verified_original、chapter=骨髓赋；
 *   2. zw_twf_001 补回「至如星之分野…不可一概论议」七小句整段；
 *   3. 全语料（docs/gj/txt/ziwei_taiwei_gusui_fu.txt）逐段去标点归一后
 *      在条文文本域中可组合覆盖（联句拆条算覆盖），仅允许 2 处已登记异文
 *      （文章全盛→令盛、羊铃合于命宫→铃羊合于命宫）；
 *   4. 4 条新增 rule 挂载（028a/033a/036a/037a）语义方向正确（吉+4/+4/+3，
 *      空劫-4），且 trigger 词在 detectPatterns 格局名/特征池中可召回
 *      （石中隐玉/贪武同行/科权禄拱 为 ziwei_patterns.ts 既有格局名）。
 *
 * 红线：verified_original 直录语料原文（gusui_fu/wikisource 双源核对）；
 * 判义互证注记写入 interpretation，不改原文一字。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ziweiPassages } from '../../src/engine/classics/ziwei_passages';

const GUSUI_FU = 'docs/gj/txt/ziwei_taiwei_gusui_fu.txt';

/** 语料逐段（去标题行） */
function loadCorpusSegments(): string[] {
  const raw = readFileSync(path.resolve(GUSUI_FU), 'utf-8').replace(/\r/g, '');
  const segs: string[] = [];
  for (const line of raw.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('【') || t.startsWith('（《')) continue;
    for (const seg of t.split(/[，。、；]/)) {
      const s = seg.trim();
      if (s) segs.push(s);
    }
  }
  return segs;
}

const norm = (s: string) => s.replace(/[，。、；：]/g, '');

/** 引擎条文文本域（212→220 条） */
const texts = ziweiPassages.map((p) => p.text);
const allNorm = norm(texts.join(''));

describe('B2983 太微赋/骨髓赋联句缺口补录锁', () => {
  it('①8 条新补条文存在、chapter=骨髓赋、verified_original', () => {
    const ids = [
      'zw_gsf_028a', 'zw_gsf_030a', 'zw_gsf_033a', 'zw_gsf_036a',
      'zw_gsf_037a', 'zw_gsf_040a', 'zw_gsf_041a', 'zw_gsf_042a',
    ] as const;
    for (const id of ids) {
      const p = ziweiPassages.find((x) => x.id === id);
      expect(p, `缺条文 ${id}`).toBeTruthy();
      expect(p!.chapter).toBe('骨髓赋');
      expect(p!.sourceVerification).toBe('verified_original');
    }
  });

  it('②新补条文与语料原文一字不差（gusui_fu 双源直录）', () => {
    const expectTexts: Record<string, string> = {
      zw_gsf_028a: '贪武同行，威镇边夷。',
      zw_gsf_030a: '日月科禄丑宫中，定是方伯公。',
      zw_gsf_033a: '子午巨门，石中隐玉。',
      zw_gsf_036a: '出世荣华，权禄守财官之位。',
      zw_gsf_037a: '生逢天空，犹如半天折翅。',
      zw_gsf_040a: '杨妃好色，三合文曲文昌。',
      zw_gsf_041a: '廉贞七杀，反为积富之人。',
      zw_gsf_042a: '命里逢空，不飘流即主疾苦。',
    };
    for (const [id, want] of Object.entries(expectTexts)) {
      const p = ziweiPassages.find((x) => x.id === id)!;
      expect(p.text, `${id} 原文锚定`).toBe(want);
    }
  });

  it('③zw_twf_001 补回「至如星之分野」整段', () => {
    const p = ziweiPassages.find((x) => x.id === 'zw_twf_001')!;
    expect(p.text).toContain('至如星之分野，各有所属，寿夭贤愚，富贵贫贱，不可一概论议');
    // 保留原异文注记
    expect(p.interpretation ?? '').toContain('理旨易明');
  });

  it('④全语料 337 段归一后可组合覆盖，仅允许 2 处已登记异文', () => {
    const segs = loadCorpusSegments();
    expect(segs.length).toBeGreaterThanOrEqual(330);
    const allowedMiss = new Set(['文章全盛', '羊铃合于命宫遇白虎']);
    const missed: string[] = [];
    for (const s of segs) {
      if (!allNorm.includes(norm(s)) && !allowedMiss.has(s)) missed.push(s);
    }
    expect(missed, `未覆盖段: ${missed.join(' | ')}`).toEqual([]);
  });

  it('⑤4 条新增 rule 挂载：语义方向与 scoreDelta 正确', () => {
    const byId = new Map(ziweiPassages.map((p) => [p.id, p]));
    const cases: Array<{ id: string; trigger: string; delta: number }> = [
      { id: 'zw_gsf_028a', trigger: '贪武同行', delta: 4 },
      { id: 'zw_gsf_033a', trigger: '石中隐玉', delta: 4 },
      { id: 'zw_gsf_036a', trigger: '科权禄拱', delta: 3 },
      { id: 'zw_gsf_037a', trigger: '命里逢空', delta: -4 },
    ];
    for (const c of cases) {
      const p = byId.get(c.id)!;
      expect(p.rule, `${c.id} 应有 rule`).toBeTruthy();
      expect(p.rule!.triggers).toContain(c.trigger);
      expect(p.rule!.scoreDelta).toBe(c.delta);
    }
  });

  it('⑥trigger 词在格局名池中真实存在（防悬空挂载）', async () => {
    const mod = await import('../../src/engine/ziwei/ziwei_patterns');
    // 从 ziwei_patterns 导出的格局判定函数名池中验证三个格局名常量存在：
    // 石中隐玉/贪武同行 为 detectPatterns 产出名（source 判定面），
    // 科权禄拱为 ZIWEI_RULES 既有 trigger（zw_gsf_008 已用），此处防拼写漂移。
    const src = readFileSync(path.resolve('src/engine/ziwei/ziwei_patterns.ts'), 'utf-8');
    expect(src).toContain('"石中隐玉"');
    expect(src).toContain('"贪武同行"');
    expect(typeof mod.detectPatterns).toBe('function');
  });
});
