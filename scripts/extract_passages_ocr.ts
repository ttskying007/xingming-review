/**
 * OCR 文本 → 条文 TS 文件 提取管道（Phase B）
 *
 * 用法：npx tsx scripts/extract_passages_ocr.ts <ocr.txt路径> <预设名> > 输出.ts
 *
 * 预设：
 *   boshi_quanshu  — 《卜筮全书》64卦爻辞歌诀（卜筮集成1/2）→ 六爻
 *
 * 红线遵守：所有产出统一 sourceVerification: 'ocr_imported'（OCR 待人工校勘，
 * 不携带内联 rule → 不参与评分，仅展示）；禁止标记 verified_original。
 */

import * as fs from 'fs';

// ═══ 64 卦标准名（繁体，含 OCR 常见混淆修正表）═══
const HEXAGRAMS = [
  '乾為天', '坤為地', '水雷屯', '山水蒙', '水天需', '天水訟', '地水師', '水地比',
  '風天小畜', '天澤履', '地天泰', '天地否', '天火同人', '火天大有', '地山謙', '雷地豫',
  '澤雷隨', '山風蠱', '地澤臨', '風地觀', '火焰噬嗑', '山地剝', '地雷復', '天雷無妄',
  '山天大畜', '山雷頤', '澤風大過', '坎為水', '離為火', '澤山咸', '雷風恆', '天山遯',
  '雷天大壯', '火地晉', '地火明夷', '風火家人', '火澤睽', '水山蹇', '雷水解', '山澤損',
  '風雷益', '澤天夬', '天風姤', '澤地萃', '地風升', '澤水困', '水風井', '澤火革',
  '火風鼎', '震為雷', '山風艮', '風山漸', '雷澤歸妹', '雷火豐', '火山旅', '巽為風',
  '兌為澤', '風水渙', '水澤節', '風澤中孚', '雷山小過', '水火既濟', '火水未濟',
];

/** OCR 常见错字/简体 → 标准字（用于卦名归一化匹配） */
const CHAR_FIX: Record<string, string> = {
  '为': '為', '与': '與', '无': '無', '丰': '豐', '讼': '訟', '师': '師',
  '动': '動', '壮': '壯', '济': '濟', '观': '觀', '临': '臨', '离': '離',
  '兑': '兌', '颐': '頤', '遁': '遯', '泽': '澤', '风': '風', '过': '過',
  '归': '歸', '涣': '渙', '复': '復', '剥': '剝', '兰': '蘭',
};

function normalize(s: string): string {
  let out = '';
  for (const ch of s) out += CHAR_FIX[ch] ?? ch;
  return out;
}

interface ExtractedPassage {
  id: string;
  chapter: string;   // 卦名
  text: string;      // 歌诀全文（含爻位前缀说明）
  keywords: string[];
  page: number;      // 源页码（校勘追溯用）
}

/** 爻位行：前缀容忍任意括号残缺（如 (九四)四交（中中)、(九三三交（下下)），核心=爻位+交+等第 */
const YAO_RE = /^.{0,8}?(初|二|三|四|五|六|上)\s*[交爻]?\s*[（(]\s*(上上|上中|中平|中中|中下|下中|下下)\s*[)）]?\s*[：:]?\s*(.*)$/;
/** 宽松探测：一行内疑似新爻开头（防吞并下一爻内容） */
const YAO_LOOSE_RE = /[（(]\s*[初二三四五六上][六七八九]?.{0,3}[交交]\s*[（(]?\s*(上上|上中|中平|中中|中下|下中|下下)/;

const JIJIANG = ['上上', '上中', '中中', '中下', '下中', '下下'];

function extractBoshiQuanshu(raw: string): ExtractedPassage[] {
  const lines = raw.split(/\r?\n/);
  const out: ExtractedPassage[] = [];
  let curGua = '';
  let curPage = 0;
  let idx = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pm = line.match(/<<<第(\d+)页>>>/);
    if (pm) { curPage = parseInt(pm[1], 10); continue; }

    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('.')) continue;

    // 卦名行：短行且（模糊）匹配 64 卦表
    if (trimmed.length <= 6 && !trimmed.includes('：') && !trimmed.includes(':')) {
      const norm = normalize(trimmed.replace(/[（）()：:\s。，]/g, ''));
      const seen = new Set(out.map(o => o.chapter.split('·')[0]));
      const hit = HEXAGRAMS.find(h => h === norm)
        ?? (!seen.has(norm) ? HEXAGRAMS.find(h => norm.length === h.length && [...norm].filter((c, k) => c === h[k]).length >= h.length - 1) : undefined); // 模糊容错仅限未见卦
      if (hit) {
        curGua = hit;
        continue;
      }
    }

    // 爻位行
    const ym = trimmed.match(YAO_RE);
    if (ym && curGua) {
      const [, yaoPos, grade, firstFrag] = ym;
      // 收集后续行直到下一爻/卦/页尾
      const frags: string[] = firstFrag ? [firstFrag.replace(YAO_LOOSE_RE, '')] : [];
      for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
        const nxt = lines[j].trim();
        if (!nxt || nxt.startsWith('.') || /<<<第\d+页>>>/.test(nxt)) {
          if (/^[.]\d+[.]$/.test(nxt)) break;
          if (nxt && !nxt.startsWith('.')) break;
          break;
        }
        if (YAO_RE.test(nxt)) break;
        if (YAO_LOOSE_RE.test(nxt)) { frags.push(nxt.split(/[（(]/)[0]); break; }
        if (normalize(nxt).length <= 6 && HEXAGRAMS.some(h => normalize(nxt).includes(normalize(h).slice(0, 2)))) break;
        frags.push(nxt);
        const joined = frags.join('');
        // 四句七言约28字即完整
        if (joined.length >= 24) break;
      }
      const verse = frags.join('').replace(/[。；]$/, '') + '。';
      const gradeNote = `【${grade}】`;
      idx++;
      out.push({
        id: `ly_bsqsbulk_${String(idx).padStart(3, '0')}`,
        chapter: `${curGua}·${yaoPos}`,
        text: `${curGua} ${yaoPos}${gradeNote}：${verse}`,
        keywords: [curGua.slice(-2), yaoPos, grade],
        page: curPage,
      });
    }
  }
  return out;
}

// ═══ Kanripo 通用提取（mandoku ¶ 段落 → 句级断语）═══

const ZERI_TOPICS = ['祭祀', '祈福', '求嗣', '出行', '嫁娶', '安葬', '开市', '立券', '交易', '入宅', '修造', '动土', '上梁', '安床', '裁制', '捕捉', '畋猎', '取鱼', '栽种', '牧养', '破土', '启攒', '谢土', '斋醮', '沐浴', '剃头', '整容', '求医', '疗病', '词讼', '穿井', '开渠'];

interface KanripoDoc { title: string; juan: string; }

let KANRIPO_GLOBAL_IDX = 0;

function extractKanripoZeri(raw: string, docHint: string): ExtractedPassage[] {
  const out: ExtractedPassage[] = [];
  let juan = '';
  let section = '';
  const seen = new Set<string>();
  for (const lineRaw of raw.split(/\r?\n/)) {
    const line = lineRaw.replace(/\u00b6$/, '').trim(); // 去¶
    if (!line || line.startsWith('#') || line.startsWith('<pb:')) continue;
    const jm = lineRaw.match(/JUAN (.+)/);
    if (jm) { juan = jm[1].trim(); continue; }
    // 小节标题（全角空格缩进短行）
    if (/^　+\S/.test(lineRaw) && line.length <= 12 && !/[。，；]/.test(line)) {
      section = line.replace(/^　+/g, '');
      continue;
    }
    // 跳过辨讹/奏议类杂章（元断语价值低）
    if (/應刪|應改|一案|奉旨|咨文|覆准|譌/.test(section)) continue;
    // 句子切分
    for (const sent of line.split(/[。；！？○]/)) {
      const t = sent.trim();
      if (t.length < 12 || t.length > 90) continue;
      const hasTopic = ZERI_TOPICS.some(z => t.includes(z));
      const hasVerdict = /[宜忌吉凶利避]/.test(t);
      if (!hasTopic || !hasVerdict) continue;
      const key = t.slice(0, 20);
      if (seen.has(key)) continue;
      seen.add(key);
      KANRIPO_GLOBAL_IDX++;
      out.push({
        id: `zr_xjbf_${String(KANRIPO_GLOBAL_IDX).padStart(3, '0')}`,
        chapter: `${juan}${section ? '·' + section : ''}`,
        text: t + '。',
        keywords: ZERI_TOPICS.filter(z => t.includes(z)).slice(0, 3),
        page: 0,
      });
    }
  }
  return out;
}

// ═══ main ═══

function main(): void {
  const [, , file, preset] = process.argv;
  if (!file || !preset) {
    console.error('用法: npx tsx scripts/extract_passages_ocr.ts <txt> <preset>\npreset: boshi_quanshu | kanripo_zeri');
    process.exit(1);
  }
  let passages: ExtractedPassage[] = [];
  let system = 'liuyao';
  let sourceBook = '';

  if (preset === 'boshi_quanshu') {
    const raw = fs.readFileSync(file, 'utf-8');
    passages = extractBoshiQuanshu(raw);
    sourceBook = '卜筮全书（卜筮集成·OCR）';
  } else if (preset === 'kanripo_zeri') {
    // 支持目录批量：传入目录则合并全部 KR*.txt
    // 只取义例(卷三~八)/立成/宜忌/用事（卷三~十一 = 文件 003~011）；
    // 年表/月表为历表非条文，辨讹/附录为奏议杂录，均跳过
    const isDir = fs.statSync(file).isDirectory();
    let files = isDir
      ? fs.readdirSync(file).filter(f => f.endsWith('.txt')).sort().map(f => `${file}/${f}`)
      : [file];
    if (isDir) files = files.filter(f => /KR\w+_(00[3-9]|01[01])\.txt$/.test(f));
    for (const f of files) passages.push(...extractKanripoZeri(fs.readFileSync(f, 'utf-8'), f));
    system = 'zeri';
    sourceBook = '欽定協紀辨方書（四庫全書本·電子文本）';
  } else {
    console.error(`未知预设: ${preset}`);
    process.exit(1);
  }

  // 过滤过短残句
  passages = passages.filter(p => p.text.length >= 16);

  const OUT: string[] = [];
  OUT.push('/**');
  OUT.push(` * ${sourceBook} 条文批量导入（Phase B 渠道二：已 OCR 未入库）`);
  OUT.push(' * 来源文件：' + file);
  OUT.push(' * ⚠️ sourceVerification=ocr_imported：OCR 自动导入待人工校勘——');
  OUT.push(' * 不携带内联 rule（不参与评分），仅供面板展示与检索；校勘后可升级标注。');
  OUT.push(' */');
  OUT.push(`import type { ClassicPassage } from '../common/classic_passage';`);
  OUT.push();
  OUT.push(`export const ${preset}_passages: ClassicPassage[] = [`);
  for (const p of passages) {
    const kw = JSON.stringify(p.keywords);
    const text = p.text.replace(/'/g, "\\'");
    OUT.push(`  { id: '${p.id}', system: '${system}', text: '${text}', source: '${sourceBook}', chapter: '${p.chapter}', sourceVerification: 'ocr_imported', keywords: ${kw}, pageRef: 'p.${p.page}' },`);
  }
  OUT.push('];');
  console.log(OUT.join('\n'));
  console.error(`提取 ${passages.length} 条 → stdout`, );
}

main();
