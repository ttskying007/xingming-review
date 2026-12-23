/**
 * B5589 —— **阳宅导出纸上出现 37 个英文键名**（通用摘要的 `key=value` 兜底）
 *
 * 现场（真跑 `buildFengshuiSectionBlocks({type:'yang'})`，剥标签后按 `xxx=` 抽键）：
 * ```
 * houseType / ownerType / mingGuaName / shangShanXiaShui / shuangXingDaoZuo /
 * hasChengMen / assumedBirthYear / provenance / door / master / stove … 共 37 个
 * ```
 * 它们来自"没有专属排版、走通用摘要"的流派字段；`FS_KEY_LABEL` 只登记了 18 个键，
 * 于是 `FS_KEY_LABEL[k] ?? k` 把英文键名直接印到纸上（B5522–B5525 当时只补了高频十几个）。
 * 另外：数组分支用的是**裸 `k`**（漏了映射），`assumed-*` 这类"自动代入"值也是英文。
 *
 * 修法：
 *  - `FS_KEY_LABEL` 补齐实测泄漏的 37 键 + `isMatch`；
 *  - 数组分支改用 `FS_KEY_LABEL[k]`；
 *  - `FS_VALUE_LABEL` 补八宅东四/西四（同值不同义：宅型 vs 命主类型）、推定来源值；
 *    `assumed-*` 统一为「推定值（自动代入）」；
 *  - **判据进闸门**：`findRawKeyLabels()`（`scripts/lib/export_text_leaks.mjs`）抽正文里的 `key=`，
 *    阳宅/阴宅导出闸门任一 rawKey > 0 ⇒ exit 1。
 *
 * 本锁：①判据反向自证（`houseType=` 必抓，HTML 属性不误报）；②两套真实报告 rawKey 均 0；
 * ③源码里 `FS_KEY_LABEL` 已登记代表键、数组分支不再用裸 `k`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { findRawKeyLabels, findRawValueCodes } from '../../scripts/lib/export_text_leaks.mjs';

const YANG_GATE = 'scripts/audit_yang_export_coverage.mjs';
const YIN_GATE = 'scripts/audit_yin_export_key_coverage.mjs';
const CLI = 'node_modules/tsx/dist/cli.mjs';

function runJson(script: string): { rawKeyTotal: number; rawKeys: string[] } {
  const out = execFileSync(process.execPath, [CLI, script, '--json'], { encoding: 'utf8' });
  return JSON.parse(out.slice(out.indexOf('{')));
}

describe('B5589 导出正文的英文键名', () => {
  it('① 判据反向自证：`key=value` 必抓；HTML 属性（style/class/fill）不误报', () => {
    const html = '<div style="x" class="y"><span>宅型=东四宅，houseType=east4</span>'
      + '<svg><path fill="none" stroke-width="1"/></svg></div>';
    const r = findRawKeyLabels(html);
    expect(r.keys).toContain('houseType');
    expect(r.keys).not.toContain('style');
    expect(r.keys).not.toContain('class');
    expect(r.keys).not.toContain('fill');
    // allow 列表可豁免（技术字段）
    expect(findRawKeyLabels('abc=1，techKey=2', ['techKey']).keys).toEqual(['abc']);
    expect(findRawKeyLabels('<p>宅型=东四宅</p>').total).toBe(0);
  });

  it('② 真实阳宅报告：rawKey = 0（23 派 / 12 章）', () => {
    const j = runJson(YANG_GATE);
    expect(j.rawKeyTotal).toBe(0);
    expect(j.rawKeys ?? []).toEqual([]);
  }, 180_000);

  it('③ 真实阴宅报告：rawKey = 0', () => {
    const j = runJson(YIN_GATE);
    expect(j.rawKeyTotal).toBe(0);
    expect(j.rawKeys ?? []).toEqual([]);
  }, 180_000);

  /**
   * B5590 —— **键中文化了，值仍是英文码**：`宅型=east4`、`出生月=assumed-1`、`性别=absent`。
   * 嵌套摘要分支此前直接 `String(iv)`，值映射形同虚设。
   */
  it('⑤ 值判据反向自证 + 两套真实报告 rawValue = 0', () => {
    const bad = findRawValueCodes('<p>宅型=east4，出生月=assumed-1，性别=absent，日期=2026-12-08，分=71</p>');
    expect(bad.values).toEqual(expect.arrayContaining(['east4', 'assumed-1', 'absent']));
    expect(bad.values).not.toContain('2026-12-08'); // 日期不算
    expect(bad.values).not.toContain('71');
    expect(findRawValueCodes('<p>宅型=东四宅，出生月=推定值，分=71</p>').total).toBe(0);

    const yang = runJson(YANG_GATE);
    expect((yang as { rawValueTotal: number }).rawValueTotal).toBe(0);
    const yin = runJson(YIN_GATE);
    expect((yin as { rawValueTotal: number }).rawValueTotal).toBe(0);
  }, 180_000);

  it('④ 源码：实测泄漏的键都进了 FS_KEY_LABEL，数组分支不再用裸 k', () => {
    const src = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    // B5590：嵌套分支必须走统一的值渲染（键映射 + 值映射成对出现）
    expect(src).toContain('fsValueText(ik, iv)');
    expect(src).toContain('fsValueText(k, v)');
    expect(src).toContain("absent: '未提供'");
    // B5622 起键名单一真源搬到 `fengshui_key_labels.ts`；B5648 同步本锁（旧写法在 report_section_content 里找标签，已不存在）
    const labels = fs.readFileSync('src/utils/fengshui_key_labels.ts', 'utf8');
    for (const k of ['houseType', 'ownerType', 'mingGuaName', 'shangShanXiaShui', 'provenance', 'door', 'master', 'stove', 'isMatch']) {
      expect(labels, `FS_KEY_LABEL 缺 ${k}`).toContain(`${k}:`);
      expect(src, `正文构建器未接 fsKeyLabel`).toContain('fsKeyLabel');
    }
    // 数组分支：B5589 修了"裸 k"，B5596 进一步改为**逐项展开**（不再"共 N 项（见面板）"）
    expect(src).not.toContain('共 ${v.length} 项（见面板）');
    expect(src).toContain("(v.length === 0 ? '（空）' : items)");
    // 推定值不再直出 assumed-*
    expect(src).toContain('formatAssumedValue');
    // 闸门口径：rawKey > 0 必须红
    expect(fs.readFileSync(YANG_GATE, 'utf8')).toContain('rawKeys.total > 0');
    expect(fs.readFileSync(YIN_GATE, 'utf8')).toContain('rawKeys.total > 0');
  });
});
