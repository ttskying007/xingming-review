/**
 * B1430 永久测试：《青囊序》古籍接通（方向⑥·古籍条文未收录，B1418 登记清单承接）
 *
 * 殆知阁底本（钦定四库全书本）逐字切分 20 片，锚序分片、拼接恒等于全文。
 * 纯语料条目（无 PassageRule 评分规则，同 B1420/B1423 口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { qingnangXuPassages, QINGNANG_XU_BODY_ANCHORS } from '../../src/engine/fengshui/passages/qingnang_xu.ts';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 从殆知阁底本提取正文（与生成脚本同口径：首句锚→尾句锚，去空白）
const raw = read('docs/gj/txt/qingnang_xu.txt');
const si = raw.indexOf('杨公养老看雌雄');
const ei = raw.indexOf('所以祸福为错乱');
const body = raw.slice(si, ei + '所以祸福为错乱'.length).replace(/\s+/g, '');

describe('B1430 青囊序古籍接通', () => {
  it('锁1：20 片逐字命中殆知阁底本正文，且拼接恒等于全文（零遗漏零重叠）', () => {
    expect(qingnangXuPassages).toHaveLength(20);
    expect(si).toBeGreaterThan(0);
    expect(ei).toBeGreaterThan(si);
    // 每片逐字 in-body（防臆造/防 OCR 臆改）
    for (const p of qingnangXuPassages) {
      expect(p.text.length).toBeGreaterThanOrEqual(14);
      expect(body.includes(p.text)).toBe(true);
    }
    // 分片连续：首片以正文首句开头、末片以正文尾句结尾
    expect(qingnangXuPassages[0].text.startsWith('杨公养老看雌雄')).toBe(true);
    expect(qingnangXuPassages[19].text.endsWith('所以祸福为错乱')).toBe(true);
    // 拼接恒等于全文（覆盖完整性——B1423 锚序体例的加强版）
    expect(qingnangXuPassages.map(p => p.text).join('')).toBe(body);
  });

  it('锁2：ID 唯一连续 + 关键主题覆盖（雌雄/四十八局/山上水里龙神/进退神/公位）', () => {
    const ids = qingnangXuPassages.map(p => p.id);
    expect(new Set(ids).size).toBe(20);
    ids.forEach((id, i) => expect(id).toBe(`QNX_${String(i + 1).padStart(3, '0')}`));
    const all = qingnangXuPassages.map(p => p.text).join('');
    expect(all).toContain('先看金龙动不动');
    expect(all).toContain('共成四十有八局');
    expect(all).toContain('山上龙神不下水');
    expect(all).toContain('水里龙神不上山');
    expect(all).toContain('十四进神如鬼灵');
    expect(all).toContain('水是山家血脉精');
    expect(all).toContain('乾坤艮防号御街');
    // 防伪：锚点表 20 项且各在正文唯一
    expect(QINGNANG_XU_BODY_ANCHORS).toHaveLength(20);
    for (const a of QINGNANG_XU_BODY_ANCHORS) expect(body.split(a)).toHaveLength(2);
  });

  it('锁3：index 四处接线 + 全池计数 + verified_original 元数据', () => {
    const src = read('src/engine/fengshui/passages/index.ts');
    expect(src).toContain("import { qingnangXuPassages } from './qingnang_xu'");
    expect(src).toContain('...qingnangXuPassages');
    expect(src).toContain("'青囊序': qingnangXuPassages");
    expect(src).toContain('qingnangXuPassages,');
    // bySource 直查
    const bySource = (allFengshuiPassages.filter(p => p.source === '青囊序'));
    expect(bySource).toHaveLength(20);
    for (const p of qingnangXuPassages) {
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('xuankong');
    }
    // B1430 时代为纯语料口径；B1450 红线（新入库书必须至少带 1 条规则）后改为：
    // 至少 1 条挂规则（QNX_002 元关总纲），其余仍为纯语料条目
    const ruled = qingnangXuPassages.filter(p => p.rule);
    expect(ruled.length).toBeGreaterThanOrEqual(1);
    expect(ruled.every(p => p.rule!.condition && p.rule!.effect)).toBe(true);
  });
});
