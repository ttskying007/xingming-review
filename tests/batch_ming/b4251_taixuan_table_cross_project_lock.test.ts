/**
 * B4251 —— 批命提示词的**太玄数表**与神数引擎对拍
 *
 * 现场（`批命/prompts.ts`，PROMPT_ROLE / PROMPT_LOGIC_DETAILED，运行时进 systemInstruction）：
 *   天干太玄数：甲9、乙8、丙7、丁6、戊5、己4、庚3、辛2、壬1、癸0   ← **9→0 顺减，编的**
 *   地支太玄数：子9、丑8、寅7、卯6、辰5、巳4、午3、未2、申1、酉0、戌9、亥8  ← 同上（且戌亥回绕）
 *
 * 引擎（`tieban/tieban_engine.ts` 与 `shaozi/shaozi_engine.ts` 两份一致的《太玄甲子数》口诀）：
 *   天干按**合**：甲己9、乙庚8、丙辛7、丁壬6、戊癸5
 *   地支按**冲**：子午9、丑未8、寅申7、卯酉6、辰戌5、巳亥4
 *
 * ⇒ 提示词的六亲数（父=年干太玄数…）、四柱太玄总数、铁板/邵子 ID 全按错表算，
 * 与 App 盘面条文对不上，且不报错（静默降质）。**同一文件里两处表都要一致**（成片缺陷）。
 *
 * 本锁：解析引擎两份源码的表 + 提示词两处表，三方逐项相等；旧顺减表出现即红（反证）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const PROMPT = fs.readFileSync('批命/prompts.ts', 'utf8');

/** 从引擎源码里解析一张 `XXX_TAIXUAN: Record<string, number> = { … }` 表 */
function engineTable(file: string, name: string): Record<string, number> {
  const src = fs.readFileSync(file, 'utf8');
  const at = src.indexOf(`${name}: Record<string, number>`);
  expect(at, `${file} 找不到 ${name}`).toBeGreaterThan(-1);
  const end = src.indexOf('};', at);
  const block = src.slice(at, end);
  const out: Record<string, number> = {};
  for (const m of block.matchAll(/([甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥])[:：]\s*(\d)/g)) {
    out[m[1]] = Number(m[2]);
  }
  return out;
}

/** 提示词里所有「太玄数：…甲9、己9…」行的合并解析（两处表都要覆盖） */
function promptTables(): { gan: Record<string, number>; zhi: Record<string, number> } {
  const gan: Record<string, number> = {};
  const zhi: Record<string, number> = {};
  for (const line of PROMPT.split('\n')) {
    if (!line.includes('太玄数')) continue;
    // 天干：形如 `甲9、己9` （只取干支后紧跟阿拉伯数字的对）
    for (const m of line.matchAll(/([甲乙丙丁戊己庚辛壬癸])(\d)(?=[、；;，,\s）)]|$)/g)) gan[m[1]] = Number(m[2]);
    for (const m of line.matchAll(/([子丑寅卯辰巳午未申酉戌亥])(\d)(?=[、；;，,\s）)]|$)/g)) zhi[m[1]] = Number(m[2]);
  }
  return { gan, zhi };
}

describe('B4251 批命提示词太玄数表 ↔ 神数引擎对拍', () => {
  it('① 两份引擎表必须一致（tieban vs shaozi）——先证明"权威单源"', () => {
    const tg = engineTable('src/engine/tieban/tieban_engine.ts', 'TIANGAN_TAIXUAN');
    const tz = engineTable('src/engine/tieban/tieban_engine.ts', 'DIZHI_TAIXUAN');
    const sg = engineTable('src/engine/shaozi/shaozi_engine.ts', 'TIANGAN_TAIXUAN');
    const sz = engineTable('src/engine/shaozi/shaozi_engine.ts', 'DIZHI_TAIXUAN');
    expect(tg).toEqual(sg);
    expect(tz).toEqual(sz);
    expect(Object.keys(tg).length).toBe(10);
    expect(Object.keys(tz).length).toBe(12);
  });

  it('② 提示词天干太玄数 = 引擎（按合分组：甲己9…戊癸5）', () => {
    const eng = engineTable('src/engine/tieban/tieban_engine.ts', 'TIANGAN_TAIXUAN');
    const p = promptTables().gan;
    const diffs = GAN.filter((g) => p[g] !== eng[g]).map((g) => `${g}: 引擎=${eng[g]} 提示词=${p[g]}`);
    expect(diffs, `天干太玄数不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('③ 提示词地支太玄数 = 引擎（按冲分组：子午9…巳亥4）', () => {
    const eng = engineTable('src/engine/tieban/tieban_engine.ts', 'DIZHI_TAIXUAN');
    const p = promptTables().zhi;
    const diffs = ZHI.filter((z) => p[z] !== eng[z]).map((z) => `${z}: 引擎=${eng[z]} 提示词=${p[z]}`);
    expect(diffs, `地支太玄数不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('④ 旧"9→0 顺减"表不许复活', () => {
    expect(PROMPT).not.toContain('甲9、乙8、丙7、丁6、戊5、己4、庚3、辛2、壬1、癸0');
    expect(PROMPT).not.toContain('子9、丑8、寅7、卯6、辰5、巳4、午3、未2、申1、酉0、戌9、亥8');
    // 口诀必须写在提示词里（模型据此可自检）
    expect(PROMPT).toContain('甲己子午九');
  });

  it('⑤ 反证：旧"顺减表"的特征是**阳干对、阴干全错**（合组没并进去）', () => {
    const eng = engineTable('src/engine/tieban/tieban_engine.ts', 'TIANGAN_TAIXUAN');
    const oldGan: Record<string, number> = { 甲: 9, 乙: 8, 丙: 7, 丁: 6, 戊: 5, 己: 4, 庚: 3, 辛: 2, 壬: 1, 癸: 0 };
    const bad = GAN.filter((g) => oldGan[g] !== eng[g]);
    // 错的是**阴干**（合组另一半）：己庚辛壬癸；甲丙戊乙丁恰好相等 ⇒ 只抽查阳干会以为“表是对的”
    expect(bad).toEqual(['己', '庚', '辛', '壬', '癸']);

    const engZhi = engineTable('src/engine/tieban/tieban_engine.ts', 'DIZHI_TAIXUAN');
    const oldZhi: Record<string, number> = { 子: 9, 丑: 8, 寅: 7, 卯: 6, 辰: 5, 巳: 4, 午: 3, 未: 2, 申: 1, 酉: 0, 戌: 9, 亥: 8 };
    const badZhi = ZHI.filter((z) => oldZhi[z] !== engZhi[z]);
    expect(badZhi).toEqual(['午', '未', '申', '酉', '戌', '亥']); // 后六支全错（前六支恰好对）
  });
});
