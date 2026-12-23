/**
 * 全体系古籍规则覆盖度审计（Phase A1）
 *
 * 统计口径：全体系 × 每书籍 { 实录条数 / 可触发(rule)条数 / 接线档位 / 目标 / 缺口 }
 * 风水部分复用 coverage_audit.ts 的 runCoverageAudit；其余体系在本脚本登记接线注册表。
 *
 * 运行：npx tsx scripts/audit_rules_coverage.ts > docs/全体系规则覆盖度审计报告.md
 */

import { runCoverageAudit, formatCoverageReport } from '../src/engine/fengshui/passages/coverage_audit';
import type { ClassicPassage } from '../src/engine/common/classic_passage';
import { ziweiPassages } from '../src/engine/classics/ziwei_passages';
import { qimenPassages } from '../src/engine/classics/qimen_passages';
import { liuyaoPassages } from '../src/engine/classics/liuyao_passages';
import { guolaoPassages } from '../src/engine/classics/guolao_passages';
import { hehunPassages } from '../src/engine/classics/hehun_passages';
import { zeriPassages } from '../src/engine/classics/zeri_passages';
import { xingmingPassages } from '../src/engine/classics/xingming_passages';
import { huangjiPassages } from '../src/engine/classics/huangji_passages';
import { RULE_BASE, developerRules, VERIFIED_RULES } from '../src/engine/rule_base';
import { EXPANSION_RULES } from '../src/engine/expansion_rules';
import { CORE_RULES } from '../src/engine/core_rules';
import { SHENSHA_LIB } from '../src/engine/bazi/shensha_lib';
import { loadFullClauses } from '../src/engine/tieban/tieban_clauses_full';

// ═══════════════════════════════════════
// 全体系接线注册表（静态登记，与源码同步维护）
// 档位：参与计算 | 算法内嵌 | 仅展示 | 未接线
// ═══════════════════════════════════════

interface SystemWiring {
  system: string;
  entry: string;          // 条文库文件
  consumer: string;       // 消费点
  status: '参与计算' | '算法内嵌' | '仅展示' | '未接线';
  note: string;
}

const SYSTEM_WIRING: SystemWiring[] = [
  // ── 风水（四模块）──
  { system: '风水·阴宅', entry: 'fengshui/passages/*', consumer: 'yin/index.ts executePassageRules→applyPassageEvidenceToScores', status: '参与计算', note: '五维分±10/同维±20' },
  { system: '风水·阳宅', entry: 'fengshui/passages/*', consumer: 'yang/scoring.ts calculateYangAdjustment', status: '参与计算', note: 'overall ±20' },
  { system: '风水·门店', entry: 'fengshui/passages/*', consumer: 'yang/shop_layout_engine.ts', status: '参与计算', note: '' },
  { system: '风水·居家', entry: 'fengshui/passages/*', consumer: 'yang/residential_layout_engine.ts', status: '参与计算', note: '' },
  { system: '风水·撼龙经九星', entry: 'fengshui/passages/*', consumer: 'yin/dragon_vein_trace.ts traceDragonVein', status: '算法内嵌', note: '' },
  { system: '风水·葬书四象', entry: 'fengshui/passages/*', consumer: 'yin/point_selection.ts evaluateXuePoint', status: '算法内嵌', note: '' },
  // ── 八字 ──
  { system: '八字·神煞DSL', entry: 'bazi/shensha_lib.ts', consumer: 'bazi_engine/shensha_batch', status: '参与计算', note: '301 神煞' },
  { system: '八字·P0条文', entry: 'bazi/bazi_p0_passages.ts', consumer: 'processor/bazi_readings', status: '参与计算', note: '' },
  { system: '八字·来源条文', entry: 'bazi/bazi_source_passages.ts', consumer: 'bazi_source_passages 消费链', status: '参与计算', note: '' },
  { system: '八字·RULE_BASE', entry: 'rule_base.ts(618)', consumer: 'rule_executor 状态/相位/宫位校验', status: '参与计算', note: '证据链回溯' },
  // ── classics 八体系（当前证据链仅面板展示，netAdjustment 未回灌评分——Phase C 接线目标）──
  { system: '紫微', entry: 'classics/ziwei_passages.ts(+bulk)', consumer: 'ziwei_classic_link evaluateZiweiClassics→ZiweiPanel 组装层折入显示总分（ziwei_scoring 明确不在引擎层接线防双计）', status: '参与计算', note: 'Phase C：净调整限幅±20' },
  { system: '奇门', entry: 'classics/qimen_passages.ts', consumer: 'analyzeYongshen classicAdjustment（格局/三吉门特征）', status: '参与计算', note: 'Phase C：证据链并入用神分析对象' },
  { system: '六爻', entry: 'classics/liuyao_passages.ts', consumer: 'liuyao_classic_link→analyzeWangshuai classicAdjustment', status: '参与计算', note: 'Phase C：证据链并入旺衰分析对象' },
  { system: '七政·果老', entry: 'classics/guolao_passages.ts', consumer: 'guolao_classic_link→computeQizhengYearScore（±5）；核心观测+定格132 经 ALL_SCORABLE_RULES', status: '参与计算', note: 'Phase C：经典层证据链折入年度评分' },
  { system: '合婚', entry: 'classics/hehun_passages.ts', consumer: 'synastry_engine calculateSynastry classicAdjustment', status: '参与计算', note: 'Phase C：净调整限幅±10折入总分' },
  { system: '择日', entry: 'classics/zeri_passages.ts(+bulk)', consumer: 'comprehensiveSelection adjustedScore（協紀辨方書宜忌）', status: '参与计算', note: 'Phase C：±3 参考分，排序键不变' },
  { system: '姓名', entry: 'classics/xingming_passages.ts', consumer: 'name_analysis_engine analyzeName classicAdjustment', status: '参与计算', note: 'Phase C：净调整限幅±5折入总评' },
  { system: '皇极·经典', entry: 'classics/huangji_passages.ts', consumer: 'huangji classic link 展示', status: '仅展示', note: '天书6143条另行走查表' },
  // ── 神数（查表输出，算法内嵌）──
  { system: '铁板神数', entry: 'tieban/tieban_clauses_full.ts', consumer: 'tieban_engine 查表考刻+八卦加则', status: '算法内嵌', note: '16924 条' },
  { system: '邵子神数', entry: 'shaozi/shaozi_clauses_full.ts', consumer: 'shaozi_engine 河洛起卦+六亲主题匹配', status: '算法内嵌', note: '6144 条；考刻待补（Phase D）' },
  { system: '皇极天书', entry: 'huangji/huangji_tianshu_data.ts', consumer: 'huangji_clause_matcher', status: '算法内嵌', note: '6143 条' },
  { system: '大定数', entry: 'dading/dading_tables.ts 等', consumer: 'dading_engine 四宫卦/三盘运限', status: '算法内嵌', note: '' },
];

// ═══ helpers ═══

function mdTable(headers: string[], rows: (string | number)[][]): string {
  const head = `| ${headers.join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map(r => `| ${r.join(' | ')} |`).join('\n');
  return `${head}\n${sep}\n${body}`;
}

function groupBy<T>(arr: T[], key: (t: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const item of arr) {
    const k = key(item);
    (out[k] ??= []).push(item);
  }
  return out;
}

/** classics 单体系审计段 */
function classicsSection(name: string, passages: ClassicPassage[], target: number): string {
  const bySource = groupBy(passages, p => p.source || '未知');
  const rows = Object.entries(bySource)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([src, list]) => {
      const withRule = list.filter(p => p.rule && (p.rule.triggers?.length ?? 0) > 0).length;
      const withKeywords = list.filter(p => (p.keywords?.length ?? 0) > 0).length;
      const unverified = list.filter(p => p.sourceVerification !== 'verified_original').length;
      return [src, list.length, withRule, withKeywords, unverified];
    });
  const total = passages.length;
  return `
### ${name}（${total} 条 / 目标 ≥${target}${total < target ? `，**缺口 ${target - total}**` : '，达标'}）

${mdTable(['书籍(source)', '条数', '内联规则(rule)', '有关键词', '非 verified_original'], rows)}
`;
}

// ═══ main ═══

function main(): void {
  const lines: string[] = [];
  const P = (s = '') => lines.push(s);

  P('# 全体系规则覆盖度审计报告');
  P();
  P('> 生成：见本次命令输出（脚本不写墙钟；如需时间请用 shell 记录）');
  P('> 脚本：`npx tsx scripts/audit_rules_coverage.ts`');
  P('> 口径：实录条数 = 运行时真实统计；缺口 = max(0, 目标 − 实录)；接线档位见各节。');

  // ── 一、风水 ──
  P();
  P('## 一、风水条文库（阴宅/阳宅/门店/居家 四模块）');
  P();
  try {
    const r = runCoverageAudit();
    P(formatCoverageReport(r));
  } catch (e) {
    P(`（风水 coverage_audit 调用失败：${(e as Error).message}）`);
  }

  // ── 二、classics 八体系 ──
  P();
  P('## 二、classics 八体系条文库（classic_rule_engine 统一评估）');
  P();
  P('> 当前档位：八体系中 紫微/合婚/姓名/六爻/奇门/择日/果老 已参与计算（见第五节注册表）；奇门/六爻为证据链并入分析对象而非改排序分，择日为参考分 adjustedScore（排序键不变）。');
  P(classicsSection('紫微', ziweiPassages as unknown as ClassicPassage[], 150));
  P(classicsSection('奇门遁甲', qimenPassages as unknown as ClassicPassage[], 150));
  P(classicsSection('六爻（卜筮正宗/增删卜易）', liuyaoPassages as unknown as ClassicPassage[], 150));
  P(classicsSection('七政四余·果老星宗', guolaoPassages as unknown as ClassicPassage[], 150));
  P(classicsSection('合婚', hehunPassages as unknown as ClassicPassage[], 100));
  P(classicsSection('择日（协纪辨方书等）', zeriPassages as unknown as ClassicPassage[], 150));
  P(classicsSection('姓名学', xingmingPassages as unknown as ClassicPassage[], 100));
  P(classicsSection('皇极经世（经典层）', huangjiPassages as unknown as ClassicPassage[], 100));

  // ── 三、八字规则库 ──
  P();
  P('## 三、八字与总控规则库');
  P();
  {
    const groups: [string, typeof developerRules][] = [
      ['developerRules', developerRules],
      ['VERIFIED_RULES', VERIFIED_RULES],
      ['EXPANSION_RULES', EXPANSION_RULES],
      ['CORE_RULES', CORE_RULES],
    ];
    const verDist: Record<string, number> = {};
    let canScoreTrue = 0;
    for (const r of RULE_BASE) {
      verDist[r.sourceVerification] = (verDist[r.sourceVerification] ?? 0) + 1;
      if (r.canScore) canScoreTrue++;
    }
    P(mdTable(
      ['规则组', '条数'],
      [...groups.map(([n, g]) => [n, g.length]), ['RULE_BASE 合计', RULE_BASE.length], ['canScore=true', canScoreTrue]],
    ));
    P();
    P('sourceVerification 分布：' + Object.entries(verDist).map(([k, v]) => `${k}=${v}`).join('、'));
    P(`- 八字神煞 DSL：${SHENSHA_LIB.length} 条（参与计算）`);
  }

  // ── 四、神数条文库 ──
  P();
  P('## 四、神数条文库（查表输出，算法内嵌）');
  P();
  {
    const tieban = loadFullClauses().length;
    P(mdTable(
      ['体系', '条文数', '接线状态'],
      [
        ['铁板神数', tieban, '考刻(八刻数表)+八卦加则两段式'],
        ['邵子神数', 6144, '河洛起卦+六亲主题匹配；⚠️ 考刻缺失（Phase D3）'],
        ['皇极天书', 6143, '%126 天书序号+十三千钥匹配'],
        ['大定数', '—(表驱动)', '四柱大定数→先天元数→四宫卦'],
      ],
    ));
  }

  // ── 五、全体系接线注册表 ──
  P();
  P('## 五、全体系接线注册表（WIRING_REGISTRY）');
  P();
  P(mdTable(
    ['体系', '条文库', '消费点', '档位', '备注'],
    SYSTEM_WIRING.map(w => [w.system, w.entry, w.consumer, w.status, w.note]),
  ));
  const displayOnly = SYSTEM_WIRING.filter(w => w.status === '仅展示');
  P();
  P(`**未接入计算的体系（仅展示）：${displayOnly.map(w => w.system).join('、')}** —— Phase C 接线目标。`);

  // ── 六、缺口总览与补录排期（数据源：docs/70本逐本对账表.md + 本审计实测）──
  P();
  P('## 六、缺口总览与补录排期（Phase B）');
  P();
  P('### 6.1 渠道一：公版古籍网络电子文本（优先，命中即转 TS 条文）');
  P();
  P(mdTable(
    ['书名', '目标体系', '现状', '检索渠道'],
    [
      ['地理大成（山法全书/平阳全书/六经注）', '风水峦头', '未入库（38 本未 OCR 之列）', '维基文库/ctext/国学大师'],
      ['大六壬心镜/推命学/秘本', '六壬（新增）', '未入库', 'ctext/维基文库'],
      ['撼龙经/疑龙经补遗', '风水峦头', '218/58 条，可扩充', 'ctext（全文公版）'],
      ['葬书/青囊奥语/天玉经', '风水理气', '155/31/366 条', 'ctext（已大部入库，校勘补遗）'],
      ['皇极经世书', '皇极', '53+12 条，缺巨', '维基文库（邵雍全集电子版多）'],
      ['协纪辨方书', '择日', '已入库：Kanripo 36卷全量下载，义例/宜忌113条（Phase B 完成）✅', 'zh.wikisource.org ✅'],
      ['增删卜易', '六爻', '已入库：ctext wiki 卷一~四断语457条（Phase B 完成）✅', 'ctext.org/wiki res=497805 ✅'],
      ['紫微斗数全书', '紫微', '已入库：维基文库卷一~三 105条（Phase B 完成），总量87→192 ✅', 'zh.wikisource.org ✅'],
      ['三命通会/渊海子平/滴天髓', '八字', '散入 source_passages，可系统化', 'ctext/维基文库'],
      ['卜筮正宗/易冒/易隐', '六爻', '49/0/0 条（增删卜易已入库457条），可扩充', 'ctext/维基文库'],
      ['奇门遁甲统宗/遁甲演义/烟波钓叟歌', '奇门', '53 条总量，缺巨', 'ctext/维基文库'],
      ['紫微斗数全书·卷二宫位断诀等', '紫微', '已入库105条（总量192）✅，卷二宫位断诀待补提', 'zh.wikisource.org ✅'],
      ['果老星宗/星学大成/张果星宗', '七政四余', '34+19 条，缺巨', '维基文库/术数网站'],
    ],
  ));
  P();
  P('### 6.2 渠道二：已 OCR 未入库（10 本待评估）');
  P();
  P(mdTable(
    ['书名', '目标体系', 'OCR 文本位置'],
    [
      ['中国神秘文化典籍类编·卜筮集成 1/2', '六爻', '补充资料_提取/'],
      ['中国神秘文化典籍类编·术数集成 1-4', '杂占/命理', '补充资料_提取/'],
      ['中国神秘文化典籍类编·选择集成', '择日', '补充资料_提取/'],
      ['地理葬埋黑通书', '风水阴宅', '补充资料_提取/'],
      ['大汉原陵秘葬经', '风水阴宅（葬法）', '补充资料_提取/'],
      ['新刻星平总会命海全编', '八字/七政', '补充资料_提取/'],
      ['重刻校增武侯八门神书', '奇门', '补充资料_提取/'],
    ],
  ));
  P();
  P('### 6.3 渠道三：扫描件 OCR 排期（无现成电子版者）');
  P();
  P('优先级：命理类 > 风水理气 > 风水峦头 > 杂类。工具链沿用 `extract_supplements.py` + `补充资料_提取/` 管道；逐本进度回写 `docs/70本逐本对账表.md`。');

  console.log(lines.join('\n'));
}

main();
