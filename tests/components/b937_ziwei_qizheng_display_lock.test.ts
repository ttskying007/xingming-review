/**
 * B937 永久测试：紫微 / 七政余项显示补建（用户指令③）
 *
 * 审计：解析 ZiweiChart / AstroChart 接口全字段对拍 src/components 消费面。
 *   - ZiweiChart 3 个零引用：birthYearZhiIndex / birthLunarMonth / birthHourIdx
 *     （排盘输入索引，批次63 斗君推算用）→ ZiweiPanel 转为可读「排盘参数」行。
 *   - AstroChart 2 个零引用：fertility（生育评估模型）/ moonIndex（身宫·太阴所在）。
 *     · fertility → BaziPanel 新增 <FertilitySection>（主标签页名为「八字与生育模型」
 *       却此前无任何生育内容）。
 *     · moonIndex → 判定为**内部数值索引**：其语义等价物 `shenGongName`（身宫，
 *       即太阴所在宫）已在 QizhengPanel 显示，故不另显原始索引（白名单豁免，
 *       本测试要求豁免项有对应语义显示证据）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

function collectComponentSources(dir = 'src/components'): string {
  let out = '';
  for (const e of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${e}`;
    if (statSync(join(ROOT, rel)).isDirectory()) out += collectComponentSources(rel);
    else if (/\.tsx?$/.test(e)) out += readSrc(rel);
  }
  return out;
}

function interfaceFields(path: string, name: string): string[] {
  const m = new RegExp(`export interface ${name}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(readSrc(path));
  if (!m) return [];
  return [...m[1].matchAll(/^ {2}([A-Za-z_]\w*)\??:/gm)].map((x) => x[1]);
}

describe('B937: 紫微排盘参数显示', () => {
  it('ZiweiPanel 渲染 birthLunarMonth / birthHourIdx / birthYearZhiIndex', () => {
    const s = readSrc('src/components/panels/ZiweiPanel.tsx');
    for (const f of ['birthLunarMonth', 'birthHourIdx', 'birthYearZhiIndex']) {
      expect(s, `${f} 未渲染`).toContain(`ziweiChart.${f}`);
    }
    expect(s).toContain('排盘参数');
  });
});

describe('B937: 生育评估模型显示', () => {
  const s = readSrc('src/components/panels/BaziPanel.tsx');

  it('FertilitySection 定义并挂载（读 report.astrometricData.fertility）', () => {
    expect(s).toContain('function FertilitySection');
    expect(s).toContain('<FertilitySection fertility={report.astrometricData?.fertility} />');
  });

  it('核心字段与免责/证据链/现实校准均已渲染', () => {
    for (const f of [
      'conceptionSignal', 'pregnancyStability', 'miscarriageRiskSignal',
      'natalConceptionSignal', 'natalPregnancyStability', 'natalMiscarriageRiskSignal',
      'bestWindows', 'evidenceChain', 'clinicalAdvice', 'realityCalibration',
    ]) {
      expect(s, `${f} 未渲染`).toContain(f);
    }
    expect(s).toContain('术数提示与免责（非医学建议）');
  });
});

describe('B937: 紫微/七政字段消费覆盖率锁', () => {
  it('ZiweiChart 全部字段在组件层有引用', () => {
    const fields = interfaceFields('src/engine/ziwei/ziwei_engine.ts', 'ZiweiChart');
    expect(fields.length).toBeGreaterThan(10);
    const comps = collectComponentSources();
    const missing = fields.filter((f) => !comps.includes(f));
    expect(missing, `ZiweiChart 算了但不显示：${missing.join(', ')}`).toEqual([]);
  });

  it('AstroChart 仅允许内部索引豁免（且豁免项须有语义显示证据）', () => {
    const fields = interfaceFields('src/engine/types.ts', 'AstroChart');
    const comps = collectComponentSources();
    const missing = fields.filter((f) => !comps.includes(f));
    // 白名单：内部数值索引（语义等价物已显示）。新增豁免需在此登记并说明理由。
    const INTERNAL_INDEX_WHITELIST = ['moonIndex'];
    const unexpected = missing.filter((f) => !INTERNAL_INDEX_WHITELIST.includes(f));
    expect(unexpected, `AstroChart 算了但不显示：${unexpected.join(', ')}`).toEqual([]);
    // 豁免依据：moonIndex = 身宫/太阴所在宫 → 其语义显示证据为 QizhengPanel 的 shenGongName
    if (missing.includes('moonIndex')) {
      expect(readSrc('src/components/panels/QizhengPanel.tsx')).toContain('chart.shenGongName');
    }
  });
});
