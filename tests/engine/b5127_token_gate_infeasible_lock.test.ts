/**
 * B5127 —— **负结论**：做不了「token 不可达」自动闸门（三次尝试均因分母不对失败）
 *
 * 目标：判断「规则 `condition` 引用的 token 有没有生产点」，以便自动发现“永不触发的规则”
 * （B5125 人工查出 `ZS_038` 五不葬里 4/5 个 token 无生产点）。
 *
 * 三次尝试：
 * 1. 「token 出现在 `feature_registry.ts` 即算有生产者」⇒ 报出**上千个**“不可达”；
 *    原因：绝大多数 token 由引擎**动态拼装**（`zeri_*` / `month_*` / `layout_*` / `sand_at_*` …）。
 * 2. 「加家族前缀白名单（≈40 个前缀）」⇒ 仍报 **1,871** 个；
 *    原因：前缀表永远补不全（`room_*_dir_*_fix`、`ming_*_house_*`、`nayin_clash_*` …）。
 * 3. 「只查字面量」⇒ 先报 **0（假绿）**；
 *    原因：过滤写成 `!f.includes('passages/')`，而 Windows 路径是 `passages\\` ⇒ **永不命中**，
 *    条文文件漏进“生产者池”，于是所有 token 都“看起来有生产点”。
 *
 * ⇒ 结论：静态扫描在这个库里**不可能给出可信数字**；这类判断只能靠
 * ①**运行时**（真跑一次分析看实际 feature 集合）或 ②**人工逐条**（审计报告 §〇）。
 * 与其造一只会骗人的闸门，不如不做 —— 本锁只保证「这个负结论被写下来，不被人重新踩第三次」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = fs.readFileSync('docs/fengshui_rules_application_audit.md', 'utf8');

describe('B5127 「token 不可达」闸门的负结论', () => {
  it('① 审计报告写明：这条自动闸门**不可行**，且列出三次失败与原因', () => {
    expect(DOC).toContain('做不了「token 不可达」自动闸门');
    expect(DOC).toContain('分母不对');
    // 三次失败的关键词都要在，避免只剩一句“不行”
    expect(DOC).toContain('动态生成');
    expect(DOC).toContain('前缀表');
    expect(DOC).toContain('假绿');
  });

  it('② 报告指明了**可用的替代路径**（运行时 / 人工逐条）', () => {
    expect(DOC).toContain('只能靠运行时');
    expect(DOC).toContain('人工逐条');
  });

  it('③ 反证·没有因此放弃 B5125 的人工结论：§〇 缺口表仍在且含 4 个 token', () => {
    for (const t of ['broken_mountain', 'rocky_terrain', 'isolated_peak', 'pass_mountain']) {
      expect(DOC).toContain(t);
    }
    expect(DOC).toContain('ZS_038');
  });

  it('④ 路径分隔符教训必须写下来（这是第三次同类失败）', () => {
    // 路径分隔符教训：文档里写的是 Windows 反斜杠导致过滤永不命中（此处不比对反斜杠本身，避免转义噪音）
    expect(DOC).toContain('永不命中');
    expect(DOC).toContain('Windows');
  });
});
