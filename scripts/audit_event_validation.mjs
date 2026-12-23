#!/usr/bin/env node
/**
 * B5679（复审 §04）—— 事件回测指标（**需要用户提供的独立标签样本**）。
 * 用法：npx tsx scripts/audit_event_validation.mjs --file labels.json
 * JSON：{ labels: ValidationLabel[], predictions: ValidationPrediction[] }
 * 退出码：0 已计算；3 没有样本（诚实：不编造）；2 用法/JSON 错误
 */
import fs from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { file: { type: 'string' }, json: { type: 'boolean', default: false } } });
if (!values.file) {
  console.error('未提供 --file <labels.json>：事件回测需要独立标签样本（不编造指标）。');
  process.exit(3);
}
let payload;
try {
  payload = JSON.parse(fs.readFileSync(values.file, 'utf8'));
} catch (e) {
  console.error(`读取/解析失败：${e instanceof Error ? e.message : String(e)}`);
  process.exit(2);
}
const labels = Array.isArray(payload?.labels) ? payload.labels : [];
const predictions = Array.isArray(payload?.predictions) ? payload.predictions : [];
if (labels.length === 0) {
  console.error('样本里没有 labels：事件回测需要已确认的"发生/未发生"标签（不编造指标）。');
  process.exit(3);
}
const { validateEvents } = await import('../src/engine/event_validation.ts');
const m = validateEvents(labels, predictions);
if (values.json) {
  console.log(JSON.stringify(m, null, 1));
} else {
  console.log(`事件回测：标签 ${m.labels}（可评估 ${m.evaluable}）｜TP ${m.tp} FP ${m.fp} FN ${m.fn} TN ${m.tn}`);
  console.log(`精确率 ${m.precision ?? '—'} ｜ 召回率 ${m.recall ?? '—'} ｜ Brier ${m.brier ?? '—'}`);
  for (const n of m.notes) console.log(`· ${n}`);
  if (m.brier === null) console.log('· 没有概率输出 ⇒ 不展示可靠性曲线（解释分不能代替概率）');
}
