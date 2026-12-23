/**
 * B3653 锁：发布检查清单**不许再漂移成"照着做会出错"的文档**
 *
 * 由来（B3652 同类，同一个坑的第二次）：`docs/发布检查清单.md` 的 §1 还写着
 * 「`npm run build` = `tsx inject_sw_version && vite build && esbuild server.ts`」与
 * 「全仓 2,791 文件 / 18,227 用例」，而现行流程早已是「暂存构建 + 指针原子替换 + restart 自动自证」、
 * 基线也到了 2,895 / 18,628。**照旧文档做，会在脏工作区构建 → 失败，或被陈旧闸门拒绝。**
 *
 * 本锁把"文档必须提到现行流程的每一环"钉住（不锁具体数字——数字随用例变化，台账是事实源）：
 * 五步顺序、preflight **十三步**（含证据隔离 B3899、重复函数棘轮 B3942、兜底闸门×4 B3943、发布物自洽 B3676、历史库自洽 B3646、依赖安全 B3687）、verify:prod 六条、发布期观测工具、history_full 备份口径。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DOC = fs.readFileSync(path.join(process.cwd(), 'docs', '发布检查清单.md'), 'utf8');

describe('B3653 发布检查清单与现行流程一致', () => {
  it('锁1：有五步顺序，且顺序是「提交代码 → build → restart → 提交产物」', () => {
    const iCommit = DOC.indexOf('提交代码');
    const iBuild = DOC.indexOf('npm run build');
    const iRestart = DOC.indexOf('npm run restart:prod');
    const iArtifact = DOC.indexOf('同步构建产物');
    expect(iCommit).toBeGreaterThan(-1);
    expect(iBuild).toBeGreaterThan(iCommit);
    expect(iRestart).toBeGreaterThan(iBuild);
    expect(iArtifact).toBeGreaterThan(iRestart);
  });

  it('锁2：preflight 十三步里必须写清"证据隔离"（B3899）、"重复函数棘轮"（B3942）、"兜底闸门×4"（B3943）、"发布物自洽"（B3676）、"历史库自洽"（B3646）、依赖安全（B3687）与烟测', () => {
    expect(DOC).toContain('npm run preflight');
    expect(DOC).toContain('历史库自洽');
    expect(DOC).toMatch(/14 面板/);
    expect(DOC).toContain('audit:history');
    // B3676：发布物自洽（index.html 引用的资源必须存在）也是门禁的一步
    expect(DOC).toContain('发布物自洽');
    // B3687：依赖安全（npm audit critical/high 阻断）同样是门禁的一步
    expect(DOC).toContain('依赖安全');
    // B3899/B3942/B3943/B4010：preflight 由七步扩到 **十五步**
    // （证据隔离、重复函数棘轮、兜底闸门×4、兜底扩展 zeroish+三元链 else）
    expect(DOC.includes('十七步') || DOC.includes('十八步')).toBe(true);
    expect(DOC).toContain('证据隔离');
    // 防文档“步数漂移”：旧口径必须被清掉（本次发现行 10 仍写“九步”、行 32 步骤表还是旧顺序）
    expect(DOC).not.toContain('preflight` 九步');
    expect(DOC).not.toContain('preflight` 十步');
  });

  it('锁3：部署自证六条要有"跑的是当前代码（HEAD 或其后代）"这条口径', () => {
    expect(DOC).toContain('npm run verify:prod');
    expect(DOC).toMatch(/源码 HEAD 或其后代/);
    expect(DOC).toContain('近 10 分钟无真实错误');
  });

  it('锁4：发布期可用性观测与 history_full 备份口径都在（都是吃过亏的事）', () => {
    expect(DOC).toContain('watch_site_during_build.mjs');
    expect(DOC).toContain('history_full');
    expect(DOC).toMatch(/丢 blob/);
  });

  /**
   * **B5236**：B5206 把"历史基线数字"整段撤掉（改为只指向 AGENTS.md §十 单一真源）——
   * 比"给旧数字加日期"更彻底，但本条原来硬要求 `2,791` **必须存在**，整片跑就红。
   * 现改为两种形态都允许：不出现 ⇒ 合格；出现 ⇒ 必须带"历史"标注。
   */
  it('锁5：旧数字要么不出现，要么必须带"历史"标注（不许再被当成现行值）', () => {
    for (const stale of ['2,791', '3,114', '19,547']) {
      const idx = DOC.indexOf(stale);
      if (idx < 0) continue;
      const around = DOC.slice(Math.max(0, idx - 60), idx + 60);
      expect(around, stale + ' 出现了却没有"历史"标注').toMatch(/历史/);
    }
    expect(DOC).toContain('AGENTS.md');
  });
});

/**
 * B3944 — 文档"步数漂移"本身要被锁住
 *
 * 由来：preflight 从 9 → 10 → 13 步，但 `docs/发布检查清单.md` 第 10 行仍写"九步"、
 * 第 32 行的步骤表还是旧顺序 —— 而 `b3653` 锁2 只断言 `toContain('九步')`，
 * **因此它一直是绿的**（锁被陈旧文档喂饱）。这是"锁保护能力却锚在旧位置上"的又一例。
 * 本锁让"步数"与"步骤名"同时受约束，且**禁止旧口径残留**。
 */
describe('B3944 发布清单步数口径', () => {
  it('锁6：十三步的六个纯静态不变量门都在文档里点名', () => {
    const doc = fs.readFileSync('docs/发布检查清单.md', 'utf8');
    for (const k of ['证据隔离', '重复导出函数棘轮', '兜底闸门×4', '族内未留痕', '互比棘轮 0', '域型 semantic 0', '域外 verdict 0']) {
      expect(doc, `清单缺少：${k}`).toContain(k);
    }
  });

  it('锁7：文档里不许残留旧步数口径（九步/十步）', () => {
    const doc = fs.readFileSync('docs/发布检查清单.md', 'utf8');
    expect(doc.includes('preflight` 九步')).toBe(false);
    expect(doc.includes('preflight` 十步')).toBe(false);
    expect(['十四步','十五步','十六步','十七步','十八步'].some((t) => doc.includes(t))).toBe(true);
  });

  it('锁8：preflight 步骤数口径 —— 17 个无条件步 + 1 个 build 条件步', () => {
    const pre = fs.readFileSync('scripts/preflight.mjs', 'utf8');
    const ls = pre.split(String.fromCharCode(10));
    const plain = ls.filter((l) => l.startsWith('run(')).length;
    const cond = ls.filter((l) => l.startsWith('if (!skipBuild) run(')).length;
    // B4010：+1（兜底闸门·zeroish 索引类 + 三元链 else 合并步）
    // B4024：+1（路由重复闸门 —— 跨文件同 method+path = 0）
    // B4030：+1（代码卫生：require 使用 + 零引用导出棘轮 + 闸门覆盖率）
    expect(plain).toBe(17); // 语法 + 证据隔离 + tsc + 棘轮 + **路由重复** + 兜底x4 + 兜底扩展 + 新鲜度 + 自洽 + 体积 + 冒烟 + 历史库 + 依赖
    expect(cond).toBe(1);   // build：--skip-build 时跳过
  });
});
