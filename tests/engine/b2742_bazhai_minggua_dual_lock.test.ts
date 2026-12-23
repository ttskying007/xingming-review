/**
 * B2742 永久锁：八宅门主灶建议命卦双口径（《八宅明镜》以命为主）
 *
 * 背景：B2741 用户反馈「大门宜开生气方类建议对多数坐向不可信」——宅卦单口径对
 *   命宅不配者与《八宅明镜》命卦主断相悖。修复：BazhaiChart 加 mingGuaStars/mingGuaName；
 *   scoreBazhai 门主灶三建议宅卦+命卦并陈，异方时标注「两说异方优先取命卦同方」。
 * 语证：《八宅明镜》以命卦起大游年为主断（命为体宅为用）；通行大游年歌 B502/B2741 已锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bazhaiPlugin, calculateMingGua } from '../../src/engine/fengshui/yang/bazhai.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B2742: 八宅命卦双口径', () => {
  it('锁1：BazhaiChart 契约扩展（mingGuaStars/mingGuaName 可选字段）', () => {
    const s = readSrc('src/engine/fengshui/types.ts');
    expect(s).toContain('mingGuaStars?: Record<string, string>;');
    expect(s).toContain('mingGuaName?: string;');
    expect(s).toContain('B2742：命卦游年星分布');
  });

  it('锁2：buildBazhaiChart 以命卦起游年填 mingGuaStars（64 对口径同 B2741 锁5）', () => {
    const s = readSrc('src/engine/fengshui/yang/bazhai.ts');
    // B3902 迁移：能力不变（命卦口径仍填 mingGuaStars），但**位置**从"字面行"改为"解析后的宫位"，
    // 且不再允许 `|| '中宫'` 兜底（中宫不是可开门方位）。
    expect(s).toContain('mingGuaStars[dir] = getYouNianStar(mingGuaStr, gua);');
    expect(s.includes("mingGuaStars[PALACE_DIR[num] || '中宫']")).toBe(false);
    expect(s).toContain('palaceDirForGua');
    expect(s).toContain('B2742：命卦游年星分布');
  });

  it('锁3：宅命相配同方场景——坎宅坎命（1990 男=坎命）大门建议单口径+同方标注', () => {
    // 1990 男：y=90, (100-90)%9=1 → 坎命；坎宅（子山）东四配东四
    const r = bazhaiPlugin.analyze({ type: 'yang', sitting: '子', facing: '午', ownerBirthYear: 1990, gender: 'male' } as never);
    const door = (r.recommendations ?? []).find((x: string) => x.includes('大门宜开'));
    expect(door).toBeTruthy();
    // 坎命生气=巽（东南）、坎宅生气=巽——同方
    expect(door).toContain('东南');
    expect(door).toContain('同方');
  });

  it('锁4：命宅不配异方场景——离命女（1940）配坎宅：双口径并陈+命卦标注', () => {
    // 1940 女：(40-4)%9=0→9=离命；坎宅生气=东南（巽）、离命生气=东（震）——异方
    expect(calculateMingGua(1940, 'female')).toBe(9);
    const r = bazhaiPlugin.analyze({ type: 'yang', sitting: '子', facing: '午', ownerBirthYear: 1940, gender: 'female' } as never);
    const door = (r.recommendations ?? []).find((x: string) => x.includes('大门宜开'));
    expect(door).toContain('宅卦生气位');
    expect(door).toContain('命卦离生气位');
    expect(door).toContain('两说异方时优先取命卦同方');
    // 离命三吉方运行时验证：生气东/天医东南/延年北（大游年歌「离六五绝延祸生天」离起顺布）
    const stove = (r.recommendations ?? []).find((x: string) => x.includes('灶位宜设'));
    expect(stove).toContain('命卦天医位');
    const bed = (r.recommendations ?? []).find((x: string) => x.includes('主卧宜在'));
    expect(bed).toContain('命卦延年位');
  });

  it('锁5：scoreBazhai 三建议全走双口径分支（灶位/主卧同构）', () => {
    const s = readSrc('src/engine/fengshui/yang/bazhai.ts');
    expect(s).toContain('宅卦天医位）或${tyMing[0]}方（命卦天医位）');
    expect(s).toContain('宅卦延年位）或${ynMing[0]}方（命卦延年位）');
    expect(s).toContain('两说异方时优先取命卦同方');
  });
});
