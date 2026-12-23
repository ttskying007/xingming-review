import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5022 —— **决策页里每条"现状"都要能对到代码**（B5002 就是在这里栽过一次）
 *
 * `docs/待裁定_六项产品决定_20261124.md` 是让用户 5 分钟拍板的东西；
 * 它写的"现状态"若与代码不符，用户就会按错误的前提做决定。
 * 本锁只校验**能从代码机械核对**的几条（其余靠台账里的实测记录）。
 */

const DOC = 'docs/待裁定_六项产品决定_20261124.md';

describe('B5022 六项决策页的"现状"与代码一致', () => {
  it('① `?omit=` 默认仍是全量（不带参数不裁剪）', () => {
    const s = fs.readFileSync('server.ts', 'utf8');
    // 允许列表来自 query；不带 omit ⇒ list 为空 ⇒ 不裁剪
    expect(s).toContain("const raw = req.query?.omit;");
    expect(s).toContain('if (!omit.length) return obj;');
    expect(fs.readFileSync(DOC, 'utf8')).toContain('默认仍是全量');
  });

  it('② 陡坡水带默认关（引擎 `=== true` 判定 + 面板 `?? false`）', () => {
    const eng = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(eng).toContain('hydrologySteepFade: config.hydrologySteepFade === true');
    const scene = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    expect(scene).toContain('hydrologySteepFade ?? false');
    expect(fs.readFileSync(DOC, 'utf8')).toContain('默认关');
  });

  it('③ 家人冲煞策略全 0（文档说的"只需填 3 个数"必须为真）', () => {
    const s = fs.readFileSync('src/engine/family_members.ts', 'utf8');
    const i = s.indexOf('export const FAMILY_SCORE_POLICY');
    const block = s.slice(i, i + 400);
    expect(block).toContain('avoidPenalty: 0');
    expect(block).toContain('cautionPenalty: 0');
    expect(block).toContain('yearLevelPenalizes: false');
    expect(fs.readFileSync(DOC, 'utf8')).toContain('全 0');
  });

  it('④ 面板半径默认 10（文档 ② 的核心事实）', () => {
    const s = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
    expect(s).toContain('useState(10)');
    expect(fs.readFileSync(DOC, 'utf8')).toContain('useState(10)');
  });

  it('⑤ 审计脚本默认 2（文档说的"工具口径"）', () => {
    const a = fs.readFileSync('scripts/audit_famous_tomb_scores.mjs', 'utf8');
    expect(a).toContain("args[i + 1] : '2'");
    const b = fs.readFileSync('scripts/audit_judgement_trigger_rate.mjs', 'utf8');
    expect(b).toContain("pick('--radius', '2')");
  });
});
