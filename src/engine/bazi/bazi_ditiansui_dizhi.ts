// B3239 滴天髓阐微·地支章机判（陽支动且强/生方怕动库宜开/败地逢冲仔细推）
// 语料：ditiansui_chanwei_clean.txt @12360-12440（原文+原注+任氏曰；OCR 陰陽=阴阳照录）。
// 判据面：四柱支对冲结构（生方=寅申巳亥/四败=子午卯酉/四库=辰戌丑未）。
// 登记不装：①「暮库逢冲则发」任注明谬（与 yuanmiao_6 四库逢刑冲互斥照录——通会口径 vs 滴天髓口径并存）②刑穿「义无所取俗谬姑置之」（任氏削之）③暗冲暗会（彼我喜忌依赖用神体系不可静态机判）④陽支动且强/陰支静且专（泛性总论无触发结构）。
// 甄别不装：「生方怕动」任注春夏金水反伤活变句（须司令通盘）。

export interface DiZhiNote {
  verdict: string;
  quote: string;
  negative?: boolean;
}

const CHONG_PAIRS: Array<[string, string]> = [
  ['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥'],
];

function findChong(zhis: string[]): Array<[string, string]> {
  const seen = new Set<string>();
  const hits: Array<[string, string]> = [];
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      const a = zhis[i], b = zhis[j];
      const p = CHONG_PAIRS.find(([x, y]) => (a === x && b === y) || (a === y && b === x));
      if (p) {
        const key = p.join('');
        if (!seen.has(key)) { seen.add(key); hits.push(p); }
      }
    }
  }
  return hits;
}

const SHENG_FANG = ['寅', '申', '巳', '亥'];
const BAI_DI = ['子', '午', '卯', '酉'];

export function assessDitiansuiDizhi(pillars: Array<{ gan: string; zhi: string }>): DiZhiNote[] {
  const notes: DiZhiNote[] = [];
  if (pillars.length < 2) return notes;
  const zhis = pillars.map((p) => p.zhi);
  const chongs = findChong(zhis);
  for (const [a, b] of chongs) {
    if (SHENG_FANG.includes(a) && SHENG_FANG.includes(b)) {
      notes.push({ verdict: `${a}${b}生方逢冲——生方怕动，两败俱伤战克不静`, quote: '生方怕动', negative: true });
    } else if (BAI_DI.includes(a) && BAI_DI.includes(b)) {
      notes.push({ verdict: `${a}${b}败地逢冲仔细推——用金水则可冲，用木火则不可冲（司令旺相活看）`, quote: '败地逢冲仔细推' });
    }
    // 库冲不注：滴天髓任注「暮库逢冲则发后人之谬」与 yuanmiao_6 通会口径互斥照录，登记不装
  }
  return notes;
}
