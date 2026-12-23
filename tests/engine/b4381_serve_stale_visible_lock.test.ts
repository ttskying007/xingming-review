/**
 * B4381 —— 服务端 serve-stale（B4380）必须**传到用户眼前**
 *
 * B4380 让"两源皆败"回退到过期缓存并返回 `stale:true / staleAgeMs`，但客户端只读 `elevation`
 * ⇒ "用的是 6 小时前的高程"这件事**完全静默**。本批把它接到 `DEMMetadata.warning` 与 `degraded` 上。
 *
 * 判据：
 *  ① 客户端解析 `json.stale === true` 并累计最大陈旧时长；
 *  ② `metadata.warning` 出现"高程来自 N 分钟前的缓存"；
 *  ③ `metadata.degraded` 为 true（供面板"降级"提示与质量闸门使用）；
 *  ④ **反证**：该分支只应存在于 `fetchFromOpenMeteo`（OpenTopoData 没有 serve-stale 语义，
 *     首版改错函数导致 tsc 报 `staleServed` 未定义 —— 这条锁防复发）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

/** 截取某函数体（花括号配对） */
const bodyOf = (name: string): string => {
  const i = SRC.indexOf(`async function ${name}(`);
  expect(i, `${name} 不存在`).toBeGreaterThan(0);
  let j = SRC.indexOf('{', i);
  let depth = 0;
  const start = j;
  for (; j < SRC.length; j += 1) {
    if (SRC[j] === '{') depth += 1;
    else if (SRC[j] === '}') { depth -= 1; if (depth === 0) return SRC.slice(start + 1, j); }
  }
  return SRC.slice(start + 1);
};

describe('B4381 serve-stale 必须透出到 metadata', () => {
  it('① 解析 `stale` 并累计陈旧时长（在 fetchFromOpenMeteo 内）', () => {
    const b = bodyOf('fetchFromOpenMeteo');
    expect(b).toContain('json?.stale === true');
    expect(b).toContain('staleServed = true');
    expect(b).toContain('staleAgeMsMax = Math.max(staleAgeMsMax, Number(json.staleAgeMs) || 0)');
  });

  /**
   * B4390 —— 按**能力**迁移：文案组装已抽到纯函数 `buildDemWarningList()`（否则测试根本跑不到那一行：
   * 逐点批次跑不完，8s 源超时先到 ⇒ 直接合成地形）。能力不变：
   * `fetchFromOpenMeteo` 必须**调用**该函数并把结果并进 warnings；函数里那句文案必须存在。
   */
  it('② warning 文案含"分钟前的缓存"（纯函数负责），③ degraded 计入 staleServed', () => {
    const b = bodyOf('fetchFromOpenMeteo');
    expect(b).toContain('buildDemWarningList(');
    expect(b).toContain('staleServed, staleAgeMsMax, approxServed, approxDistanceMax');
    expect(SRC).toMatch(/高程来自 \$\{Math\.round\(input\.staleAgeMsMax \/ 60000\)\} 分钟前的缓存/);
    expect(b).toMatch(/degraded: validRate < 0\.7 \|\| resolutionDegraded \|\| rateLimited \|\| staleServed/);
  });

  it('④ 反证：`staleServed` 只出现在 fetchFromOpenMeteo（别改到 OpenTopoData 头上）', () => {
    expect(bodyOf('fetchFromOpenTopoData')).not.toContain('staleServed');
  });

  it('⑤ 声明与使用同函数（防"用到了但没声明"的 tsc 错误复发）', () => {
    const b = bodyOf('fetchFromOpenMeteo');
    expect(b).toContain('let staleServed = false;');
    expect(b).toContain('let staleAgeMsMax = 0;');
  });
});
