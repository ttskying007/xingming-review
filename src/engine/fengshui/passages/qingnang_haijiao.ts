/**
 * 《青囊海角经》— 托名黄石公授赤松子，晋·郭璞传（旧题）
 *
 * 玄女青囊系统祖书：三般卦、九曜三吉五凶、辅星翻卦之源，
 * 兼收九星形体（贪巨武形格）与穴赋（巧拙穴赋）形法韵文。
 * 原文来源：1994 重庆出版社《中国神秘文化典籍类编·堪舆集成》排印本
 * （OCR：补充资料_提取/类编_03堪舆集成1，汇考二~四 p78-159，排印清晰）。
 * 直录段经校 OCR 讹字后标 verified_original（蒸→气/垒→气/青翼→青囊等）。
 */
import { FengshuiPassage } from './types';

const source = '青囊海角经';

export const qingnangHaijiaoPassages: FengshuiPassage[] = [
  // ── 丘公颂·三般卦总纲 ──
  {
    id: 'QNHJ_001', text: '元女青囊海角经，神仙传授甚分明，有人会得三般卦，五百年中一间生。', source, chapter: '堪舆集成·汇考二·丘公颂', sourceVerification: 'verified_original', keywords: ['三般卦', '青囊海角', '元女传授'], school: 'yanggong',
  },
  {
    id: 'QNHJ_002', text: '青囊自古秘斯文，但寻多年旧冢坟，山水变时局也变，便知吉凶见分明。', source, chapter: '堪舆集成·汇考二·丘公颂', sourceVerification: 'verified_original', keywords: ['覆验旧坟', '山水变局', '吉凶分明'], school: 'yanggong',
  },
  // ── 峦头理气体用 ──
  {
    id: 'QNHJ_003', text: '峦头与理气并行而不悖，须取三吉之势而求三吉之卦，庶见体用不相离。', source, chapter: '堪舆集成·汇考二·上集注', sourceVerification: 'verified_original', keywords: ['峦头理气', '体用不相离', '三吉之势'], school: 'yanggong',
  }, // B1559：总诀型 always+0 分伪 rule 撤除（幽灵收尾，删 rule 留条文）
  // ── 三吉五凶 ──
  {
    id: 'QNHJ_004', text: '凡三吉：贪巨武。生气主官爵，天医主财货，福德主人丁。五鬼横祸官灾，绝命败绝死亡，绝体残疾刑伤，游魂逃移淫荡，本宫孤寡败亡。', source, chapter: '堪舆集成·汇考三·中集', sourceVerification: 'verified_original', keywords: ['三吉', '贪巨武', '五凶', '生气天医福德'], school: 'yanggong',
  },
  {
    id: 'QNHJ_005', text: '五凶山不宜高大，作主不宜尖射，明堂不宜高陵。三吉平洋，三吉水来朝；平洋三吉，宜向对五凶，外卫不可缺。惟三吉山高，五凶低拱，此即有文有武之象。', source, chapter: '堪舆集成·汇考三·中集', sourceVerification: 'verified_original', keywords: ['五凶山', '尖射', '三吉山高', '五凶低拱'], school: 'yanggong',
  },
  {
    id: 'QNHJ_006', text: '三吉来山，阴山阳落，阳山阴落，虽无流泉，亦上吉；阳山阳落而阴水朝，阴山阴落而阳水朝，亦次吉；否则不吉，难以取用。', source, chapter: '堪舆集成·汇考三·中集', sourceVerification: 'verified_original', keywords: ['阴山阳落', '阳山阴落', '阴阳相配'], school: 'yanggong',
  },
  {
    id: 'QNHJ_007', text: '三吉，水朝入上吉，流去次吉，长流大吉，短流次吉。五凶，水朝入大凶，流去小凶，长流大凶，短流小凶。生气水主官禄，天医水主财货，福德水主人丁。', source, chapter: '堪舆集成·汇考三·中集', sourceVerification: 'verified_original', keywords: ['三吉水朝', '五凶水朝', '生气水', '福德水'], school: 'yanggong',
  },
  // ── 有山无水/有水无山之局 ──
  {
    id: 'QNHJ_008', text: '阴阳俱有少流源，但有长冈并远峦，用得步中生气穴，也多财禄也多官。此言有山无水者之局。', source, chapter: '堪舆集成·汇考二·上集', sourceVerification: 'verified_original', keywords: ['有山无水', '长冈远峦', '生气穴'], school: 'yanggong',
  },
  {
    id: 'QNHJ_009', text: '阴阳位上本无山，只有长水绕涧泉，但向水流朝处下，此间荣贵定如山。此言有水无山者之局。凡三吉若得一水长远，虽无山阜，迎水作穴，主大富贵。', source, chapter: '堪舆集成·汇考二·上集', sourceVerification: 'verified_original', keywords: ['有水无山', '迎水作穴', '长水绕涧'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_terrain', 'water_curved_incoming'] }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '迎水作穴', recommendation: '平洋无山之地得一水长远弯绕，迎水作穴亦主富贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'QNHJ_010', text: '六贵须求十里山，短支旁陇用应难，山行十里非真骨，切莫迁移误世间。', source, chapter: '堪舆集成·汇考二·上集', sourceVerification: 'verified_original', keywords: ['六贵', '十里山', '短支旁陇'], school: 'yanggong',
  },
  // ── 九星形体 ──
  {
    id: 'QNHJ_011', text: '贪狼圆圆尖峰起，枢密龙图地。贪狼势若奎字木，声名天下禄。贪狼背后落空亡，葬后绝儿郎。', source, chapter: '堪舆集成·汇考三·九星穿变', sourceVerification: 'verified_original', keywords: ['贪狼尖峰', '奎字木', '背后空亡'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['greedy_wolf_peak'] }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '贪狼秀峰', recommendation: '贪狼圆尖秀峰端正起顶者主贵，惟须背后有靠不落空亡' }, applicableTo: ['yin'] },
  },
  {
    id: 'QNHJ_012', text: '武曲圆厚无欹灭，顿鼓悬钟觅端的。此星最厚不取薄，三三五五如城郭，或如宝盖叠层峦，或如莲花形绰约，端正方知福禄昌。', source, chapter: '堪舆集成·汇考三·九星穿变', sourceVerification: 'verified_original', keywords: ['武曲圆厚', '顿鼓悬钟', '最厚不取薄'], school: 'luantou',
  },
  {
    id: 'QNHJ_013', text: '巨门端正不喜偏，巍巍正立如冠冕，楼台累累列屏障，御街生笏连云端。若见穿珠冕旒龙，断定出三公。', source, chapter: '堪舆集成·汇考三·九星穿变', sourceVerification: 'verified_original', keywords: ['巨门端正', '冠冕', '穿珠冕旒'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['giant_gate_peak'] }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '巨门冠冕', recommendation: '巨门星体端正如冠冕、不偏不欹者为贵格之砂' }, applicableTo: ['yin'] },
  },
  // ── 穴法赋 ──
  {
    id: 'QNHJ_014', text: '旺龙势猛，穴前必有横拦。来势猛者，就弱处以偏安。湾环去水直兮，取逆流而横障。脉有浮沉，要识浅深之妙理；局分偏正，要明坐向之深机。', source, chapter: '堪舆集成·汇考四·穴赋', sourceVerification: 'verified_original', keywords: ['旺龙横拦', '就弱偏安', '浅深妙理'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['desk_mountain_present'] }, effect: { scoreDelta: 2, confidence: 0.75, aspect: '穴前横拦', recommendation: '旺龙势猛须穴前有案横拦收气，来势猛者就弱处偏安' }, applicableTo: ['yin'] },
  },
  {
    id: 'QNHJ_015', text: '龙有臧否穴须知，穴有巧拙难整齐。若还只闻好头面，假穴常瞒真乳见。误葬每因求正面，岂识真元奇妙处，仙人多是下偏坡。只用源流来处好，起家须是好公婆。', source, chapter: '堪舆集成·汇考四·巧拙穴赋', sourceVerification: 'verified_original', keywords: ['巧拙穴赋', '假穴瞒真', '仙人下偏坡', '好公婆'], school: 'luantou',
  },
];
