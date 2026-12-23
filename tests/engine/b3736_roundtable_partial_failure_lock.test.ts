/**
 * B3736 锁：圆桌会议**全员缺席不该回 200**（部分缺席要给 degraded 徽标）
 *
 * 现状（改前）：所有专家 LLM 都失败时，`runRoundtable` 仍返回"主持人开场 + 主持人总结"两份 turn，
 * 路由 200 —— 用户会以为圆桌真的开完了，实际没有任何专家结论。
 * 部分失败时也只有 `absentExperts: []` 这个字段可推断，UI 不解析就不知道结论残缺。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = () => fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'roundtable', 'types.ts'), 'utf8');
const ORCH = () => fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'roundtable', 'orchestrator.ts'), 'utf8');
const ROUTE = () => fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'roundtable.ts'), 'utf8');

describe('B3736 圆桌部分/全员失败语义', () => {
  it('锁1：结果类型带 degraded / allExpertsFailed', () => {
    const s = TYPES();
    expect(s).toContain('degraded?: boolean;');
    expect(s).toContain('allExpertsFailed?: boolean;');
  });

  it('锁2：编排层按"是否有专家出结论"计算这两个标记', () => {
    const s = ORCH();
    expect(s).toContain('const allExpertsFailed = expertsUsed.length === 0');
    expect(s).toContain('degraded: absentExperts.length > 0 && expertsUsed.length > 0');
  });

  it('锁2b：`expertsUsed` 只算**真的产出结论**的专家（B3736b 实测口径错误）', () => {
    const s = ORCH();
    expect(s).toContain('const expertsWithVerdicts: string[] = []');
    expect(s).toContain('expertsWithVerdicts.push(expert.id)');
    expect(s).toContain('const expertsUsed = expertsWithVerdicts;');
    // 旧写法（把"跑了但零结论"的也算 used）不许回来
    expect(s).not.toContain('const expertsUsed = expertResults.map(e => e.expertId);');
  });

  it('锁3：路由对全员缺席回 503 + retryable（不再 200）', () => {
    const s = ROUTE();
    expect(s).toContain('if (result.allExpertsFailed)');
    expect(s).toContain('kind: \'upstream_unavailable\'');
    expect(s).toContain('retryable: true');
    // 仍保留部分成功路径的 200
    expect(s).toContain('return res.json(result);');
  });

  it('锁4：503 文案对用户可读（说明"所有专家模型未返回"，而不是内部错误）', () => {
    const s = ROUTE();
    expect(s).toContain('所有专家模型均未返回结果');
    expect(s).toContain('请稍后重试');
  });
});
