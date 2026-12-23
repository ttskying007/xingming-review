/**
 * B3658 — 探针自检：**"量不到"必须能让探针失败**
 *
 * 连续三批的教训（B3654/B3655/B3656）都指向同一件事：探针自身的解析/等待/转义写错时，
 * 采集结果是"恒空"，而脚本照常打印一串 `null`，人看到就以为"跑过了、没问题"。
 *
 * 这里给探针一个极小的报告器：把关键指标登记为 `required`，`finish()` 时：
 *   · 打印一行 `PROBE_ASSERT ok/fail …`（机读友好）
 *   · 任一 required 指标缺失/空 → **进程退出码 1**
 * 不改变探针原有输出，只补一条"它自己会不会红"。
 *
 * 用法：
 *   import { createProbeReport } from './lib/probe_assert.mjs';
 *   const rep = createProbeReport('yin3d');
 *   rep.metric('qiArrowCount', out.qi, { required: true, min: 1 });
 *   rep.metric('exaggeration', out.exag, { required: true });
 *   rep.finish();            // 有缺失 → exitCode = 1
 */

/** 认为"有值"的判定：null/undefined/NaN/空数组/空字符串/空对象 → 视作缺失 */
export function isPresent(v) {
  if (v === null || v === undefined) return false;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') {
    // 例如 { 生气: null, 天医: null, … } → 全 null 视为缺失
    return Object.values(v).some((x) => isPresent(x));
  }
  return true;
}

export function createProbeReport(name = 'probe', log = console) {
  const items = [];
  return {
    /** 登记一个指标；required=true 时缺失会让探针失败 */
    metric(label, value, opts = {}) {
      const { required = false, min = null, max = null, note = '' } = opts;
      const present = isPresent(value);
      let ok = present;
      let why = present ? '' : 'empty';
      if (present && min !== null && typeof value === 'number' && value < min) { ok = false; why = `< min(${min})`; }
      if (present && max !== null && typeof value === 'number' && value > max) { ok = false; why = `> max(${max})`; }
      items.push({ label, value, required, ok, why, note });
      return ok;
    },
    /** 取失败项（required 且不 ok） */
    failures() {
      return items.filter((i) => i.required && !i.ok);
    },
    /** 打印汇总；有失败项则把退出码置 1（不改动原有输出） */
    finish(target = process) {
      const bad = this.failures();
      const brief = items.map((i) => `${i.label}=${i.ok ? JSON.stringify(i.value) : `!!(${i.why})`}`).join(' ');
      log.log(`PROBE_ASSERT ${bad.length === 0 ? 'ok' : 'fail'} [${name}] ${brief}`);
      if (bad.length > 0) {
        log.error(`[probe] ✗ required 指标缺失/异常 ${bad.length} 项：` + bad.map((b) => `${b.label}(${b.why})`).join(', ')
          + ' —— 先怀疑探针读取（选择器/等待/转义），再看是否真回归');
        if (target && typeof target.exitCode === 'number') target.exitCode = 1;
      }
      return bad.length === 0;
    },
  };
}
