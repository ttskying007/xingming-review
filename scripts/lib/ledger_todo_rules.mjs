/**
 * B4921 —— 台账「待办字样」三态分诊（**关键词不等于结论**，B4920 的教训）
 *
 * 背景：台账条目动辄上千字，`grep "未实现"` 找到的往往是"**为什么不实装**"的诚实说明，
 * 或者"B492 要解决的**待办描述**"，而不是"现在还缺"。于是按关键词找"下一批做什么"极易误读
 * （B4918 真缺 / B4919 已过期 / B4920 我误读，三批三种结论）。
 *
 * 本模块把字样分成三档（**报告型，不做门禁** —— 台账是散文，自动化判定一定会误伤）：
 * - `actionable`：`登记未修` / `新发现（登记未修` / `P0`+`未修` ⇒ **真待办候选**
 * - `verify`：`待办` / `待裁定` / `P3 未修` / `TODO` ⇒ **需打开条目读上下文**
 * - `context`：`未实现` / `未实装` / `不实装` ⇒ **通常是"诚实说明"，不是缺口**
 */

/**
 * 首版把 `待修（P0|P1）` 也归进 actionable ⇒ 17 条里混进了"已修复"的表行（L62 写着「已修复（本批提交）」）。
 * **口径收紧**：actionable 只认**明确写着"登记未修"**（那是作者本人的"这是缺口"声明）。
 * 其余一律进 verify（需人读上下文）或 context（通常是"为什么不实装"的诚实说明）。
 */
const RULES = [
  { tier: 'actionable', re: /登记未修/ },
  { tier: 'verify', re: /待办|待裁定|待考证|P3 未修|TODO|下一批候选|待用户提供|简化实现登记/ },
  { tier: 'context', re: /未实现|未实装|不实装|无法实装/ },
];

/**
 * B5088 —— **台账会把仪器自己的输出抄进去**，于是仪器再跑就报"发现待办"。
 *
 * 现场（2026-11-25）：B5070 的条目里贴了 `audit_ledger_todos` 的原始输出块
 * （`**新发现（登记未修，需单独批次）** …`），并在正文里两次**引号引用**了「登记未修」
 * ⇒ 该条目写完的一瞬间，工具就从 `actionable 0` 变成 `actionable 3`，
 * 而这 3 条**全是"关于这个误判的说明"**，一条真待办也没有。
 * （同族：B4933 记录了 `b4862` 自己用模板串拼代码、被判据自己命中。）
 *
 * 判据（**结构**，不猜语义 —— 与 `stripComments` 同一条纪律）：
 * - **围栏代码块**（```…```）内的行不算 —— 那是"贴出来的仪器输出/代码样例"；
 * - 关键词被 **「」/『』/反引号/双引号** 包住的，是**引用**不是声明 ⇒ 先掩掉再匹配。
 * 真实待办是裸文本写的（`**新发现（登记未修，需单独批次）**` 这种），掩不掉。
 */
function maskQuoted(line) {
  let out = line;
  const pairs = [
    [/「([^」]{0,40})」/g, (m) => m.replace(/登记未修|未实现|未实装|待办|TODO/g, (k) => '#'.repeat(k.length))],
    [/『([^』]{0,40})』/g, (m) => m.replace(/登记未修|未实现|未实装|待办|TODO/g, (k) => '#'.repeat(k.length))],
    [/`([^`]{0,60})`/g, (m) => m.replace(/登记未修|未实现|未实装|待办|TODO/g, (k) => '#'.repeat(k.length))],
    [/“([^”]{0,40})”/g, (m) => m.replace(/登记未修|未实现|未实装|待办|TODO/g, (k) => '#'.repeat(k.length))],
  ];
  for (const [re, fn] of pairs) out = out.replace(re, fn);
  return out;
}

/**
 * @param {string} text 台账全文
 * @returns {{actionable:Array<{line:number,text:string}>, verify:Array<{line:number,text:string}>, context:Array<{line:number,text:string}>}}
 */
export function classifyLedgerTodos(text) {
  const out = { actionable: [], verify: [], context: [] };
  const lines = String(text ?? '').split(String.fromCharCode(10));
  let inFence = false;
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    if (/^\s*```/.test(raw)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const line = maskQuoted(raw);
    if (!line.trim()) continue;
    for (const r of RULES) {
      if (r.re.test(line)) {
        /**
         * B4922 —— **截断必须按码点**：`String.prototype.slice(0,200)` 会**切断代理对**
         * （emoji / 生僻字），留下孤立代理 ⇒ `JSON.stringify` 输出非法 JSON
         * （实测 `--json` 在 line 800 解析失败）。
         */
        out[r.tier].push({ line: i + 1, text: Array.from(raw.trim()).slice(0, 200).join('') });
        break;
      }
    }
  }
  return out;
}

/** 该行所在条目的标题（向上找最近的 `## `）—— 便于定位"这是哪一批的条目" */
export function ownerHeading(lines, lineNo) {
  for (let i = lineNo - 1; i >= 0; i -= 1) {
    if (/^## /.test(lines[i])) return lines[i].slice(0, 90);
  }
  return '(无标题)';
}
