/**
 * B3858 — 风水引擎「静默兜底」普查 + **单一真源**收口
 *
 * 起因：B3857 在八卦派修掉 `MOUNTAIN_TO_GUA[sitting] || '坎'`（非法山名静默当坎宅）后，
 * 全仓普查发现同一形态 **304 处**，其中"坐山/坐向 → 卦/宫"这一族（一错全错）里有 **3 处重复/静默**：
 *   ①`yang/shop_layout_engine.ts` 自带第二份 24 山→卦表（`guaMap`）+ `|| '坎'`（门店布局）；
 *   ②`yang/bazhai_residential.ts` 自带第三份（`SITTING_TO_GUA`）+ `|| '坎'`（居家布局）；
 *   ③`yang/business_date_selection.ts` `MOUNTAIN_TO_BRANCH[facing] || '午'`（择日候选筛选）。
 * 三处都会让"坐向看不出来"变成"按坎宅/午向照算"，且**没有任何痕迹**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { calculateHouseGua, houseGuaFallbacks } from '../../src/engine/fengshui/yang/bazhai_residential';

const SHOP = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
const RESID = fs.readFileSync('src/engine/fengshui/yang/bazhai_residential.ts', 'utf8');
const BIZ = fs.readFileSync('src/engine/fengshui/yang/business_date_selection.ts', 'utf8');

describe('B3858 静默兜底普查与单一真源', () => {
  it('锁1：闸门通过（"坐山→卦/宫"族内没有未裁定的兜底表）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { encoding: 'utf8', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3858', AUDIT_EVIDENCE_FILE: 'tests/fixtures/_audit_b3858/census.json' } });
    expect(out).toContain('查表兜底');
  });

  it('锁2（反证）：闸门真的会拦——塞一个未裁定的族内表必须 exit 1', () => {
    const dir = 'tests/fixtures/_audit_b3858/_tmp_b3858_drill'; // B3869: 不进 src/
    fs.mkdirSync(dir, { recursive: true });
    const bad = `${dir}/bad.ts`;
    fs.writeFileSync(bad, 'export const x = (k: string) => MOUNTAIN_TO_GUA_NEW[k] || "坎";' + String.fromCharCode(10));
    try {
      let code = 0;
      try {
        execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { stdio: 'pipe', env: { ...process.env, AUDIT_EXTRA_DIR: 'tests/fixtures/_audit_b3858', AUDIT_EVIDENCE_FILE: 'tests/fixtures/_audit_b3858/census.json' } });
      } catch (e) {
        code = (e as { status?: number }).status ?? 1;
      }
      expect(code).toBe(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁3：两份复制表已删（门店/居家都用唯一真源）', () => {
    expect(SHOP).not.toContain("const guaMap: Record<string, string> = {");
    // B3878：真源上移到 `fengshui/constants.ts`（断 chunk 环），两处消费方改为直接引 constants
    expect(SHOP).toContain("import { MOUNTAIN_TO_GUA } from '../constants';");
    expect(RESID).toContain("import { MOUNTAIN_TO_GUA } from '../constants';");
    expect(RESID).not.toMatch(/const SITTING_TO_GUA: Record<string, Gua> = \{\s*'/);
    expect(RESID).toContain('MOUNTAIN_TO_GUA as unknown as Record<string, Gua>');
  });

  it('锁4（事故回归）：非法坐向仍兜底坎，但**留痕**；合法坐向不留痕', () => {
    houseGuaFallbacks.length = 0;
    expect(calculateHouseGua('乾')).toBe('乾');
    expect(houseGuaFallbacks).toEqual([]);
    expect(calculateHouseGua('乾山巽向')).toBe('坎'); // 兜底行为不变
    expect(houseGuaFallbacks).toEqual(['乾山巽向']); // 但被记录
  });

  it('锁5：择日朝向兜底留痕（facingBranchFallbacks 存在且被写入）', () => {
    expect(BIZ).toContain('export const facingBranchFallbacks: string[] = [];');
    expect(BIZ).toContain('if (!facingResolved) facingBranchFallbacks.push(String(input.facing));');
    expect(BIZ).toContain("const facingBranch = facingResolved || '午';");
  });
});
