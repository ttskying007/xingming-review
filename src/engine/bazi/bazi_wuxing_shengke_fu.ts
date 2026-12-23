/**
 * B2437：渊海子平《五行生剋赋》@52839 装 7 判（象喻句诚实不装）
 * 反化 5 判（口径=干 1+支主气 1 共 8 字，所生五行计数≥5 触发，同 B2427 太过口径但不同语域）：
 *   金日水多→水多金沉 / 木日火多→火旺木焚 / 水日木多→木盛水缩 / 土日金多→金多土变 / 火日土多→土多火埋
 * 克绝 2 判（原文仅木/金二干）：木日金多≥5→魂归西兑 / 金日火多≥5→气散南离
 */
export interface ShengkeHit { verse: string; verdict: string; quote: string }

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

const FANHUA: Array<{ wx: string; verse: string; verdict: string }> = [
  { wx: '金', verse: '水多金沉', verdict: '北金恋水而沉形——金日水多太过，金沉水底。' },
  { wx: '木', verse: '火旺木焚', verdict: '南木飞灰而脱体——木日火多太过，木焚灰飞。' },
  { wx: '水', verse: '木盛水缩', verdict: '东水旺木以枯源——水日木多太过，水随木枯。' },
  { wx: '土', verse: '金多土变', verdict: '西土实金而虚己——土日金多太过，土泄己虚。' },
  { wx: '火', verse: '土多火埋', verdict: '火因土晦皆太过——火日土多太过，土晦火光。' },
];

export function assessWuxingShengke(pillars: Array<{ gan: string; zhi: string }>): ShengkeHit[] {
  const out: ShengkeHit[] = [];
  if (pillars.length < 4) return out;
  const dayWx = GAN_WX[pillars[2].gan];
  if (!dayWx) return out;
  const count = (wx: string) => {
    let n = 0;
    for (const p of pillars) {
      if (GAN_WX[p.gan] === wx) n++;
      if (ZHI_WX[p.zhi] === wx) n++;
    }
    return n;
  };
  for (const f of FANHUA) {
    if (dayWx === f.wx && count(SHENG[f.wx]) >= 5) {
      out.push({ verse: f.verse, verdict: f.verdict, quote: `${f.verse}` });
    }
  }
  if (dayWx === '木' && count('金') >= 5) {
    out.push({ verse: '魂归西兑', verdict: '甲乙遇金强，魂归西兑——木日金多太过，金克木绝。', quote: '甲乙遇金强，魂归西兑' });
  }
  if (dayWx === '金' && count('火') >= 5) {
    out.push({ verse: '气散南离', verdict: '庚辛逢火旺，气散南离——金日火多太过，火鎔金散。', quote: '庚辛逢火旺，气散南离' });
  }
  return out;
}
