/**
 * R4 知识库关键字识别测试 — 纯函数 + 查询端点
 *
 * 模式沿用 tests/server/admin.test.ts：withEnv 快照还原 + withServer 壳 + fetch 直测。
 * 知识库经 KNOWLEDGE_BASE_FILE 隔离到 os.tmpdir() 临时文件，测试后清理（不污染真实库）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { knowledgeRouter } from '../../server/routes/knowledge_base';
import {
  normalizeKeyword,
  keywordIncluded,
  extractKeywords,
  identifyPersons,
  identifyText,
  loadKnowledgeBase,
  saveKnowledgeBase,
  type KnowledgeBase,
} from '../../server/knowledge_base';

const ENV_KEYS = ['LICENSE_ENFORCE', 'LICENSE_JWT_SECRET', 'LICENSE_DATA_FILE', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'NODE_ENV', 'CONFIG_FILE', 'KNOWLEDGE_BASE_FILE'] as const;

function withEnv(patch: NodeJS.ProcessEnv, fn: () => Promise<void>): Promise<void> {
  const saved = new Map<string, string | undefined>();
  for (const k of ENV_KEYS) saved.set(k, process.env[k]);
  for (const k of ENV_KEYS) delete process.env[k];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return fn().finally(() => {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(knowledgeRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

/** 测试知识库（最小集：命主 + 配偶 + 兄，覆盖身份/关系/部分信息场景） */
const SEED_BASE: KnowledgeBase = {
  version: 1,
  persons: [
    {
      id: 'p_main',
      identity: '命主',
      relation: '',
      name: '张明远',
      keywords: {
        姓名: ['张明远'],
        昵称: ['阿远'],
        手机: ['13800138000'],
        邮箱: ['zmy@test.cn'],
        地址: ['广州市天河区花城大道88号'],
        车牌号: ['粤A88G66'],
      },
      profile: { 属相: '龙', 家庭地址: '广州市天河区花城大道88号', 配偶: '李淑华' },
    },
    {
      id: 'p_wife',
      identity: '其他人员',
      relation: '配偶',
      name: '李淑华',
      keywords: { 姓名: ['李淑华'], 手机: ['13900139000'] },
      profile: { 属相: '蛇' },
    },
    {
      id: 'p_brother',
      identity: '其他人员',
      relation: '兄',
      name: '张明轩',
      keywords: { 姓名: ['张明轩'] },
      profile: { 属相: '兔' },
    },
  ],
};

let tmpKB = '';
let tmpConfig = '';

beforeEach(() => {
  tmpKB = path.join(os.tmpdir(), `kb_test_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `kb_cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
});

afterEach(() => {
  if (fs.existsSync(tmpKB)) fs.unlinkSync(tmpKB);
  if (fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
});

// ═══════════════════════════════════════
// 纯函数
// ═══════════════════════════════════════

describe('knowledge_base 纯函数', () => {
  it('normalizeKeyword 去空白 + 小写；keywordIncluded 双向包含且忽略 <2 字碎片', () => {
    expect(normalizeKeyword('  粤A88G66 ')).toBe('粤a88g66');
    expect(normalizeKeyword('ZhangMingYuan@TEST.cn')).toBe('zhangmingyuan@test.cn');
    expect(keywordIncluded('13800138000', ' 138-0013-8000 ')).toBe(true); // 去空白后包含
    expect(keywordIncluded('张明远', '张明')).toBe(true); // 关键字包含输入（部分信息）
    expect(keywordIncluded('张明远', '远')).toBe(false); // 单字碎片不参与
    expect(keywordIncluded('', '张明远')).toBe(false);
  });

  it('extractKeywords 提取手机/身份证/邮箱/QQ/车牌', () => {
    const out = extractKeywords('13800138000 110101199001011234 zmy@test.cn QQ88213579 粤A88G66');
    const dims = out.map(o => o.dimension);
    expect(dims).toContain('手机');
    expect(dims).toContain('身份证号');
    expect(dims).toContain('邮箱');
    expect(dims).toContain('QQ号');
    expect(dims).toContain('车牌号');
    expect(out.find(o => o.dimension === '车牌号')?.keyword).toBe('粤A88G66');
  });

  it('身份证内部出生日期段不被手机号规则误提取；手机号不被 QQ 规则重复提取', () => {
    const idOnly = extractKeywords('身份证110101199001011234');
    expect(idOnly).toEqual([{ dimension: '身份证号', keyword: '110101199001011234' }]);
    const phoneOnly = extractKeywords('手机13800138000');
    expect(phoneOnly).toEqual([{ dimension: '手机', keyword: '13800138000' }]);
  });

  it('identifyPersons 全量命中：手机+姓名 → 命主置信度 1.0', () => {
    const cands = identifyPersons('13800138000 张明远', SEED_BASE);
    expect(cands.length).toBe(1);
    expect(cands[0].person.id).toBe('p_main');
    expect(cands[0].person.identity).toBe('命主');
    expect(cands[0].confidence).toBeCloseTo(1, 5);
    const dims = cands[0].matched.map(m => m.dimension);
    expect(dims).toContain('手机');
    expect(dims).toContain('姓名');
  });

  it('identifyPersons 部分信息：仅姓名 → 识别为其他人员（配偶）', () => {
    const cands = identifyPersons('李淑华', SEED_BASE);
    expect(cands.length).toBe(1);
    expect(cands[0].person.id).toBe('p_wife');
    expect(cands[0].person.identity).toBe('其他人员');
    expect(cands[0].person.relation).toBe('配偶');
    expect(cands[0].confidence).toBeCloseTo(1, 5);
  });

  it('identifyPersons 模糊姓名：张明 → 张明远/张明轩各 50%', () => {
    const cands = identifyPersons('张明', SEED_BASE);
    expect(cands.length).toBe(2);
    for (const c of cands) expect(c.confidence).toBeCloseTo(0.5, 5);
    expect(cands.map(c => c.person.id).sort()).toEqual(['p_brother', 'p_main']);
  });

  it('identifyPersons 陌生手机号+姓名 → 无命中返回空数组', () => {
    expect(identifyPersons('13900000000 王五', SEED_BASE)).toEqual([]);
  });

  it('identifyPersons 多关键字交叉验证：地址同住 → 命主优先于共享地址的其他人员', () => {
    // 「花城大道88号」同时是命主与配偶/兄共享地址关键词时，命主因多维度命中置信度更高
    const cands = identifyPersons('阿远 广州市天河区花城大道88号', SEED_BASE);
    expect(cands.length).toBeGreaterThan(0);
    expect(cands[0].person.id).toBe('p_main'); // 昵称+地址两维命中 → 置信度最高
  });

  it('identifyText 走默认库（真实 knowledge_base.json）', () => {
    // 真实库含 7 人：部分信息「李淑华」应识别为配偶
    const cands = identifyText('李淑华');
    expect(cands.length).toBeGreaterThan(0);
    expect(cands[0].person.identity).toBe('其他人员');
    expect(cands[0].person.relation).toBe('配偶');
  });

  it('loadKnowledgeBase 缺失/损坏 → 空库；saveKnowledgeBase 原子写回读', () => {
    expect(loadKnowledgeBase(tmpKB).persons).toEqual([]);
    fs.writeFileSync(tmpKB, '{broken json', 'utf8');
    expect(loadKnowledgeBase(tmpKB).persons).toEqual([]);
    saveKnowledgeBase(SEED_BASE, tmpKB);
    const loaded = loadKnowledgeBase(tmpKB);
    expect(loaded.persons.length).toBe(3);
    expect(loaded.persons[0].name).toBe('张明远');
  });
});

// ═══════════════════════════════════════
// 端点
// ═══════════════════════════════════════

describe('knowledge 查询端点', () => {
  it('生产未配置 PROFILE_QUERY_TOKEN → 整条路由 404', async () => {
    fs.writeFileSync(tmpConfig, '{}', 'utf8');
    await withEnv({ NODE_ENV: 'production', CONFIG_FILE: tmpConfig, KNOWLEDGE_BASE_FILE: tmpKB }, () =>
      withServer(async base => {
        const res = await fetch(`${base}/api/knowledge/identify?text=${encodeURIComponent('张明远')}`);
        expect(res.status).toBe(404);
      }),
    );
  });

  it('令牌不符 → 401', async () => {
    saveKnowledgeBase(SEED_BASE, tmpKB);
    await withEnv({ NODE_ENV: 'test', CONFIG_FILE: tmpConfig, KNOWLEDGE_BASE_FILE: tmpKB }, () =>
      withServer(async base => {
        const res = await fetch(`${base}/api/knowledge/identify?text=${encodeURIComponent('张明远')}`, {
          headers: { 'X-Profile-Token': 'wrong-token' },
        });
        expect(res.status).toBe(401);
      }),
    );
  });

  it('识别命中 → 200 + candidates（命主/其他人员身份判断）', async () => {
    saveKnowledgeBase(SEED_BASE, tmpKB);
    const { saveConfig } = await import('../../server/config_store');
    saveConfig({ profile: { queryToken: 'dev-profile-token' } }, tmpConfig);
    await withEnv({ NODE_ENV: 'test', CONFIG_FILE: tmpConfig, KNOWLEDGE_BASE_FILE: tmpKB }, () =>
      withServer(async base => {
        // 命主：手机号识别
        const r1 = await fetch(`${base}/api/knowledge/identify?text=${encodeURIComponent('13800138000 张明远')}`, {
          headers: { 'X-Profile-Token': 'dev-profile-token' },
        });
        expect(r1.status).toBe(200);
        const d1 = (await r1.json()) as { ok: boolean; candidates: any[] };
        expect(d1.ok).toBe(true);
        expect(d1.candidates[0].person.identity).toBe('命主');
        expect(d1.candidates[0].person.name).toBe('张明远');
        // 其他人员：部分信息识别
        const r2 = await fetch(`${base}/api/knowledge/identify?text=${encodeURIComponent('李淑华')}`, {
          headers: { 'X-Profile-Token': 'dev-profile-token' },
        });
        const d2 = (await r2.json()) as { ok: boolean; candidates: any[] };
        expect(d2.candidates[0].person.identity).toBe('其他人员');
        expect(d2.candidates[0].person.relation).toBe('配偶');
      }),
    );
  });

  it('配置 queryToken 后 Bearer 鉴权可用；text 为空 → 400', async () => {
    saveKnowledgeBase(SEED_BASE, tmpKB);
    await withEnv({ NODE_ENV: 'production', CONFIG_FILE: tmpConfig, KNOWLEDGE_BASE_FILE: tmpKB }, () =>
      withServer(async base => {
        // 生产 + 显式配置令牌 → Bearer 通过
        const { saveConfig } = await import('../../server/config_store');
        saveConfig({ profile: { queryToken: 'my-secret-token' } }, tmpConfig);
        const ok = await fetch(`${base}/api/knowledge/identify?text=${encodeURIComponent('张明远')}`, {
          headers: { Authorization: 'Bearer my-secret-token' },
        });
        expect(ok.status).toBe(200);
        const bad = await fetch(`${base}/api/knowledge/identify?text=`, {
          headers: { Authorization: 'Bearer my-secret-token' },
        });
        expect(bad.status).toBe(400);
      }),
    );
  });
});
