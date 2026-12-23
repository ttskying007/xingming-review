import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { verifyBirthTime } from '../../src/engine/bazi/bazi_verification';

/**
 * B4827 —— **孤儿模块的「勿再接线」要能被机器验证**（B388 登记的活性化）
 *
 * 现场（本批一度差点接线）：`unused_exports` 报 `verifyBirthTime / getBestBirthTime /
 * getTopBirthTimes` 三个「真零引用导出」⇒ 按 AGENTS「引擎有实现没接线 ⇒ 接线」的直觉，
 * 我准备把它接到 `VerificationPanel`。
 *
 * 但文件头早有 **B388 孤儿模块登记**（2026-09-11）：
 * > 全库零消费、零测试（生产定盘链实为 `ai_verification/time_rectification.ts`）……
 * > 本文件相对生产链存在已知缺陷，**勿再接线**：① 12 候选盘年/月/日柱恒同 ⇒ 六亲三项零区分度；
 * > ② `calcCharacterMatch` 硬编码 55；③ 六亲属相直配口径古籍无据；④ 未按立春分界。
 *
 * **本批实测正好验证缺陷①与②**：
 * ```
 * 12 时辰 matchScore：min 60.00 / max 62.00 / **diff 2.00**
 * （六亲 75 有差异、事件 55 恒等、性格 55 恒等；加权 0.35/0.45/0.20 后差异被稀释）
 * ```
 * ⇒ 接线后用户只会看到「12 个时辰 60–62 分」，等于没结论。
 *
 * 所以本批**不接线**，改为把这条登记做成锁：**谁再接线，这里先红**。
 */

const SRC = fs.readFileSync('src/engine/bazi/bazi_verification.ts', 'utf8');

describe('B4827 孤儿模块登记（bazi_verification）活性化', () => {
  it('① 文件头必须保留 B388 登记 + 「勿再接线」', () => {
    expect(SRC).toContain('B388 孤儿模块');
    expect(SRC).toContain('勿再接线');
    expect(SRC).toContain('time_rectification.ts');
    // 四条已知缺陷必须都写着（防被删成一句空话）
    expect(SRC).toContain('零区分度');
    expect(SRC).toContain('硬编码 55');
    expect(SRC).toContain('古籍无据');
    expect(SRC).toContain('立春');
  });

  it('② 零消费者：不许有**真实 import**（本锁自己例外：它要 import 才能测区分度）', () => {
    /**
     * B4833b —— 原来用 `execFileSync('grep', …)` 扫全仓：**整片并行时被拖到 76s** ⇒ 偶发超时假红
     * （B4352：`execFileSync` 阻塞父进程事件循环；B3582：整片里的偶发先怀疑争抢）。
     * 改为 Node 内遍历（同步但 ~1s），并显式允许本锁自己。
     */
    const walk = (dir: string, out: string[] = []): string[] => {
      if (!fs.existsSync(dir)) return out;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p2 = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p2, out);
        else if (/\.(ts|tsx)$/.test(e.name)) out.push(p2);
      }
      return out;
    };
    const SELF = 'tests/engine/b4827_orphan_module_register_lock.test.ts';
    const DEFINITION = 'src/engine/bazi/bazi_verification.ts';
    const files = [...walk('src'), ...walk('server'), ...walk('tests')];
    const re = /from\s+['"][^'"]*bazi_verification[^'"]*['"]|require\(\s*['"][^'"]*bazi_verification[^'"]*['"]\s*\)/;
    const bad: string[] = [];
    for (const f of files) {
      const norm = f.split(String.fromCharCode(92)).join('/');
      if (norm.endsWith(DEFINITION) || norm.endsWith(SELF)) continue;
      if (re.test(fs.readFileSync(f, 'utf8'))) bad.push(norm);
    }
    expect(bad, `意外 import：${bad.join(', ')}`).toHaveLength(0);
  });

  it('③ 行为：12 时辰区分度必须仍然 ≤ 5（缺陷①未修好 ⇒ 登记仍成立）', () => {
    const results = verifyBirthTime(
      { year: 1984, month: 12, day: 10, longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai', gender: '男' },
      [{ year: 2010, eventType: 'marriage', description: '结婚' }, { year: 2015, eventType: 'career', description: '升职' }],
      { fatherZodiac: '鼠', motherZodiac: '牛', siblingCount: 2, spouseZodiac: '兔' },
    );
    expect(results).toHaveLength(12);
    const scores = results.map((r) => r.matchScore);
    const diff = Math.max(...scores) - Math.min(...scores);
    // 若有人真的修好了区分度，这条会红 ⇒ 提醒同步更新 B388 登记（结论不许悄悄过期）
    expect(diff, `区分度 ${diff}（若 > 5 说明缺陷已修，请更新 B388 登记并考虑接线）`).toBeLessThanOrEqual(5);
  });

  it('④ 生产定盘链仍在（`time_rectification.ts` 被 processor 调用）', () => {
    expect(fs.existsSync('src/engine/ai_verification/time_rectification.ts')).toBe(true);
    const proc = fs.readFileSync('src/engine/processor.ts', 'utf8');
    expect(proc).toContain('rectification_engine');
    expect(fs.existsSync('src/engine/rectification_engine.ts')).toBe(true);
  });
});
