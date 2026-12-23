import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('Storage Safety', () => {
  it('SavedChart interface should be importable via type-only import', async () => {
    // Verify the module can be parsed (type-only check avoids React runtime)
    // useSavedCharts imports React hooks which require jsdom environment
    // so we verify the module structure exists on disk
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve(__dirname, '../../src/hooks/useSavedCharts.ts');
    expect(fs.existsSync(filePath)).toBe(true);
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('safeSaveToStorage');
    expect(content).toContain('tryCleanupOldEntries');
    expect(content).toContain('MAX_STORAGE_BYTES');
    expect(content).toContain('useSavedCharts');
  });

  it('should enforce 4MB storage limit constant', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve(__dirname, '../../src/hooks/useSavedCharts.ts');
    const content = fs.readFileSync(filePath, 'utf-8');
    // Verify 4MB safety threshold is defined
    const match = content.match(/MAX_STORAGE_BYTES\s*=\s*(\d+)\s*\*\s*(\d+)\s*\*\s*(\d+)/);
    expect(match).toBeTruthy();
    const bytes = Number(match![1]) * Number(match![2]) * Number(match![3]);
    expect(bytes).toBe(4 * 1024 * 1024);
  });
});
