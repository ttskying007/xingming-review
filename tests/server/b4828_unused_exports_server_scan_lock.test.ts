import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4828 —— **`unused-exports` 的扫描面漏了服务端**（B4243 同族第 3 次）
 *
 * 现场：`recognizeFloorplanImage`（户型 AI 识别）被判「真零引用」，
 * 而 `server.ts:2236` 的 `/api/fengshui/floorplan/ai-recognize` **正在调它**：
 * ```ts
 * const result = await recognizeFloorplanImage(image);
 * ```
 * 根因：`srcTexts` 只含 `src/**`（`srcFiles` + `otherSrcFiles`），**不含 `server.ts` / `server/**`**
 * ⇒ 凡「只被服务端调用」的引擎导出全被误判。
 *
 * 同族：B4243（报告字段审计漏扫 `src/engine`）、B4241（details-gaps 只扫 2 个文件）。
 * 判据：**「无读者」必须先问「扫了哪些目录」**。
 */

const SCAN = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');

/**
 * B4828b —— **证据隔离**（B3897 闸门当场抓到）：`audit_unused_exports` 默认把
 * `docs/evidence/_tmp_b4016_unused_exports.json` 写一遍 ⇒ 测试不许碰 tracking 证据。
 * 统一落到临时目录（`os.tmpdir()`），跑完即随进程销毁。
 */
import os from 'node:os';
import path from 'node:path';
const TMP_EVID = path.join(os.tmpdir(), `b4828_unused_${process.pid}.json`);

function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

describe('B4828 unused-exports 扫描面补服务端', () => {
  it('① 源码：`srcTexts` 必须包含 server 文件集合', () => {
    expect(SCAN).toContain("const serverFiles = walk(path.join(ROOT, 'server'));");
    expect(SCAN).toContain('serverFiles.push(serverEntry)');
    expect(SCAN).toMatch(/const srcTexts = \[\.\.\.srcFiles, \.\.\.otherSrcFiles, \.\.\.serverFiles\]/);
  });

  it('② 反证：`recognizeFloorplanImage` **不再**被判零引用（而 server.ts 确实在调它）', () => {
    const j = runUnused();
    expect(j.unusedList.some((s: string) => s.includes('recognizeFloorplanImage'))).toBe(false);
    // 正例锚：server.ts 里确实有这次调用（不是"删了调用让它消失"）
    const srv = fs.readFileSync('server.ts', 'utf8');
    expect(srv).toContain('recognizeFloorplanImage(image)');
  });

  it('③ 反证：判据有鉴别力（真零引用归 0 后，改验"三个桶都能分出来"）', () => {
    /**
     * B4859 —— 本锁原先断言 `unused > 0`（"不是全绿"）。逐批标 `@unwired` 之后**真值归 0**
     * ⇒ `> 0` 变成永久红。**但直接把断言删掉就等于放弃这条反证**（B4097：反证要验机制）。
     * 改为验**判据的鉴别力**：三桶（used / test-only 或 barrel / unwired-known）必须都非空，
     * 且总数自洽 —— 若 `indexCalls` 又坏掉（例如不剥注释把零引用也算 used），这三条会先红。
     */
    const j = runUnused();
    expect(j.used).toBeGreaterThan(1000);          // 大多数导出确实有人在调
    expect(j.unwiredKnown).toBeGreaterThan(10);    // 已标记的那一档存在
    expect(j.testOnly + j.barrelOnly).toBeGreaterThan(10);  // 仅测试/仅 barrel 那一档存在
    expect(j.used + j.testOnly + j.barrelOnly + j.unwiredKnown + j.unused).toBe(j.totalExports);
    expect(j.unused).toBeLessThanOrEqual(0);       // 只许降（当前 0）
  });

  it('④ 分诊工具 `audit_orphan_exports` 可用：已登记孤儿 / 待裁定 分开', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_orphan_exports.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.unusedTotal).toBe(j.registered + j.unregistered);
    /**
     * B4852/B4853 —— `registered` 现为 **0** 是**正确状态**：`@unwired` 标完之后，
     * "已登记孤儿"这一档被清空（剩下的全是 A 档真能力，尚未裁定）。
     * 故判据从「registered ≥ 1」改为**三态自洽 + 分档字段存在**：
     *  - 总数 = 两档之和（已断言）；
     *  - 两个文件数必须是**非负整数**（字段存在且有意义）；
     *  - `unregistered` 非空时必须 ≥1 个文件（防止"有孤儿却分不出文件"）。
     */
    expect(j.registered).toBeGreaterThanOrEqual(0);
    expect(j.registeredFileCount).toBeGreaterThanOrEqual(0);
    expect(j.unregisteredFileCount).toBeGreaterThanOrEqual(0);
    if (j.unregistered > 0) expect(j.unregisteredFileCount).toBeGreaterThanOrEqual(1);
    if (j.registered > 0) expect(j.registeredFileCount).toBeGreaterThanOrEqual(1);
  });
});
