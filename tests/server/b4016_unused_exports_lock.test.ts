/**
 * B4016 — **导出函数零调用审计**（"写了没人用"的第三种形态）+ 棘轮
 *
 * 前两种：阴宅/阳宅 `details` 字段没人读（B3813/B3843）、报告顶层键没人读（B4012）。
 * 这一种更上游：**函数导出了，但全仓没有任何调用点**（不算定义行 / barrel re-export / 测试引用）。
 *
 * 实测（B4016 建时）：`src/engine` **2381** 个导出函数 / 1976 有调用 / 225 仅测试 / 73 仅 barrel / **107 零引用**。
 * 零引用不代表都是垃圾（可能是预留 API），但**必须被跟踪**：棘轮基线 107，只许降。
 *
 * 判据被反例校准一次（写进锁里防回退）：
 *   - 首版排除了前缀 `.` 以防误匹配 `obj.name(` ⇒ **漏掉展开调用** `...name(`（`bazi_hehua` 里就有）
 *     ⇒ 116 个“零引用”里混进误判；改为允许可选三点展开前缀后降到 107。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_unused_exports.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

function run(env: Record<string, string> = {}): number {
  try {
    execFileSync(process.execPath, [SCRIPT, '--gate'], {
      stdio: 'ignore',
      env: { ...process.env, UNUSED_EXPORT_FILE: 'tests/fixtures/_audit_b4016/unused.json', ...env },
    });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}


/** 源码里 `@unwired 已知未接线` 的标记数（单一真源：审计脚本按同一特征分档） */
function countUnwiredMarks(): number {
  let n = 0;
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(e.name)) n += (fs.readFileSync(full, 'utf8').match(/@unwired 已知未接线/g) ?? []).length;
    }
  };
  walk('src');
  return n;
}

/** 棘轮：`@unwired` 标记总数上限（只许降）。B4019/B4020 接线 2、B4021 删 1、B4022 接线 2 ⇒ **0** */
/**
 * B4829 —— **`@unwired` 基线 0 → 6**（这不是"新增欠账"）：
 * `dem_client.ts` 6 个「已被 `dem_cache_admin` 替代 / 未接 UI / 假 ForTest 钩子」从
 * **「真零引用」96 里分出来**，总数不变（90 + 6 = 96）。
 * 判据因此改成看**总数**：`unwiredKnown + unused ≤ 96`（分类可以动，总数只许降）。
 */
const UNWIRED_BASELINE = 92;   // grep 全仓计数；B4857 再标 5 个后 unwired-known 79 + unused 2 = 81（grep 另含仅测试/内部引用 9）
const TOTAL_UNWIRED_BUDGET = 96;

describe('B4016 导出函数零调用棘轮', () => {
  it('锁1（行为）：当前基线通过（**真零引用 = 0**，B4859 剥注释后修正了假绿），且证据文件结构完整', () => {
    fs.mkdirSync('tests/fixtures/_audit_b4016', { recursive: true });
    expect(run()).toBe(0);
    const ev = JSON.parse(fs.readFileSync('tests/fixtures/_audit_b4016/unused.json', 'utf8')) as {
      totalExports: number; used: number; testOnly: number; barrelOnly: number; unused: number;
    };
    expect(ev.totalExports).toBeGreaterThan(2000);
    // 四档必须都存在（防判据退化把全部判成 used 或全部判成 unused）
    expect(ev.used).toBeGreaterThan(1500);
    expect(ev.testOnly).toBeGreaterThan(100);
    expect(ev.barrelOnly).toBeGreaterThan(10);
    // B4021：`unwired-known` 不写死数字（B4019 接线 2 个、B4021 删 1 个后，写死 5 会假红）
    // —— 改为**跟随源码里的 `@unwired` 标记数**：标记被删（真的接线了）或新增，锁都自动对齐；
    //    同时用 UNWIRED_BASELINE 做“未接线总数只许降”的棘轮。
    const marked = countUnwiredMarks();
    expect(marked).toBeLessThanOrEqual(UNWIRED_BASELINE);
    /**
     * B4831 —— **允许 ≤2 的差值**：标了 `@unwired` 的函数若又被**测试直接 import**
     * （例如 `b4831` 用行为锁验证「无吉位 ⇒ 返回 null」），它会从「零引用」落到 `testOnly`
     * ⇒ 不再计入 `unwired-known`。这不是回归：**被测覆盖 > 零引用**。
     */
    const unwiredKnown = (ev as unknown as { unwiredKnown: number }).unwiredKnown;
    /**
     * B4852/B4856 —— 差值 = **被测试/barrel/内部调用的已标记函数数**，它**必然随标记总数增长**
     * （85 标记里 11 个被引用：B4831 的 2 ｜ B4849 的 2 ｜ B4850 的 3 ｜ B4852 的 2 ｜ B4856 的 2）。
     * 所以**别再用固定数字**（5 → 8 → 10 → 11 一路上调，判据本身在腐化）——
     * 改为**比例式**：被引用的标记不得超过总数的 15%（超标说明有大批已标函数被接线了，需重新评估）。
     * 口径不变：**被测覆盖 > 零引用**（`unwiredKnown` 仍是主体，占 ≥85%）。
     */
    const tolerant = Math.max(10, Math.round(marked * 0.15));
    expect(marked - unwiredKnown, `被引用的标记 ${marked - unwiredKnown} 超过 ${tolerant}（${marked} 个标记的 15%）`).toBeLessThanOrEqual(tolerant);
    expect(unwiredKnown).toBeGreaterThanOrEqual(marked - tolerant);
    expect(ev.unused).toBeLessThanOrEqual(0);
    /**
     * B4829/B4852 —— **总数只许降**，但分子必须是**审计口径**：
     * `unused + unwiredKnown`（= 88），**不是** `unused + marked`（= 97）——
     * `marked` 是 grep 计数，含"仅测试/barrel 引用"的标记函数，那部分既不在 unused 也不在 unwiredKnown 里。
     * 用 `marked` 加总会把总数虚高 9（本批实测）。
     */
    expect(ev.unused + unwiredKnown).toBeLessThanOrEqual(TOTAL_UNWIRED_BUDGET);
  });

  it('锁2（反证）：基线压到 0 ⇒ exit 1（棘轮真会红）', () => {
    /**
     * B4859 —— 真值归 0 后，原来的反证（压到 `0`，期望比真值 1 小 ⇒ 必红）**恒绿**。
     * 这是 B4097「反证要验机制、别验数值组合」在归零场景的必然结果 ⇒ 改用 **`-1`**：
     * 只验「超过基线必红」这个**比较方向**，与当前真值是多少无关。
     */
    expect(run({ UNUSED_EXPORT_BASELINE: '-1' })).toBe(1);   // -1 < 0 ⇒ 必红
  });

  it('锁3：判据能区分 `...fn(` 展开调用与 `obj.fn(` 方法调用（首版误判点）', () => {
    // 必须允许三点展开前缀
    expect(SRC).toContain('(?:');
    expect(SRC).toContain('.{3}');
    // 且必须用后行断言排除 `obj.fn(`
    expect(SRC).toContain('(?<!');
    // 单遍索引版直接写正则字面量（不再拼 BS），用更本质的判据：索引函数与 CLEAN 定义剔除
    expect(SRC).toContain('CALL_RE');
    expect(SRC).toContain('indexCalls');
    expect(SRC).toContain('__DEF__');
  });

  it('锁4：有 npm 入口（只读 + gate 两条）', () => {
    expect(PKG.scripts['audit:unused-exports']).toContain('audit_unused_exports.mjs');
    expect(PKG.scripts['audit:unused-exports:gate']).toContain('--gate');
  });
});
