import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../db/adapter';

export function tokenizeCjk(text: string): Record<string, number> {
  const clean = (text || '')
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-z0-9._-]+/g, ' ')
    .trim();
  const freq: Record<string, number> = {};
  const parts = clean.split(/\s+/).filter(Boolean);
  for (const part of parts) {
    if (/^[a-z0-9._-]+$/.test(part)) {
      if (part.length >= 2) freq[part] = (freq[part] || 0) + 1;
    } else {
      for (let i = 0; i < part.length; i++) {
        const ch = part[i];
        freq[ch] = (freq[ch] || 0) + 0.5;
        if (i + 1 < part.length) {
          const bi = part.slice(i, i + 2);
          freq[bi] = (freq[bi] || 0) + 2;
        }
        if (i + 2 < part.length) {
          const tri = part.slice(i, i + 3);
          freq[tri] = (freq[tri] || 0) + 2.5;
        }
      }
    }
  }
  return freq;
}

export function cosineSimilarity(a: Record<string, number>, b: Record<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const k in a) {
    normA += a[k] * a[k];
    if (b[k]) dot += a[k] * b[k];
  }
  for (const k in b) {
    normB += b[k] * b[k];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function splitIntoChunks(content: string, maxLen = 260): string[] {
  const paragraphs = content
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const chunks: string[] = [];
  let buf = '';
  for (const p of paragraphs) {
    if ((buf + '\n' + p).length <= maxLen) {
      buf = buf ? `${buf}\n${p}` : p;
    } else {
      if (buf) chunks.push(buf);
      if (p.length <= maxLen) {
        buf = p;
      } else {
        for (let i = 0; i < p.length; i += maxLen) {
          chunks.push(p.slice(i, i + maxLen));
        }
        buf = '';
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length > 0 ? chunks : [content.slice(0, maxLen) || '（空文档）'];
}

export async function vectorizeDocument(docId: string): Promise<{ vectorCount: number; vectorizedAt: string }> {
  const db = getDb();
  const doc = await db.queryOne<any>('SELECT * FROM ai_kb_documents WHERE id = ?', [docId]);
  if (!doc) throw new Error(`Document ${docId} not found`);

  await db.execute('DELETE FROM ai_kb_chunks WHERE doc_id = ?', [docId]);
  const chunks = splitIntoChunks(doc.raw_content || `${doc.file_name}\n${doc.description}`);
  const now = nowStr();

  for (let idx = 0; idx < chunks.length; idx++) {
    const chunkText = chunks[idx];
    const tokens = tokenizeCjk(`${doc.file_name} ${doc.tags} ${chunkText}`);
    await db.execute(
      'INSERT INTO ai_kb_chunks (id, doc_id, chunk_index, content, tokens_json) VALUES (?, ?, ?, ?, ?)',
      [`CK_${uuid().slice(0, 10).toUpperCase()}`, docId, idx + 1, chunkText, JSON.stringify(tokens)]
    );
  }

  const vectorCount = chunks.length;
  await db.execute(
    'UPDATE ai_kb_documents SET vector_status = ?, vector_count = ?, vectorized_at = ? WHERE id = ?',
    ['已向量化', vectorCount, now, docId]
  );

  return { vectorCount, vectorizedAt: now };
}

export interface RagHit {
  docId: string;
  fileName: string;
  fileType: string;
  tags: string;
  chunkIndex: number;
  content: string;
  score: number;
}

export async function searchKnowledgeBase(queryText: string, topK = 5): Promise<RagHit[]> {
  const db = getDb();
  const qTokens = tokenizeCjk(queryText);
  const rows = await db.query<any>(
    `SELECT c.doc_id, c.chunk_index, c.content, c.tokens_json, d.file_name, d.file_type, d.tags
     FROM ai_kb_chunks c
     JOIN ai_kb_documents d ON d.id = c.doc_id
     WHERE d.vector_status = '已向量化'`
  );

  const scored: RagHit[] = [];
  for (const r of rows) {
    let tokens: Record<string, number> = {};
    try {
      tokens = JSON.parse(r.tokens_json || '{}');
    } catch {
      tokens = tokenizeCjk(r.content);
    }
    let score = cosineSimilarity(qTokens, tokens);
    if (queryText.length >= 2 && (r.content.includes(queryText) || r.file_name.includes(queryText))) {
      score += 0.35;
    }
    if (score > 0.04) {
      scored.push({
        docId: r.doc_id,
        fileName: r.file_name,
        fileType: r.file_type,
        tags: r.tags || '',
        chunkIndex: Number(r.chunk_index),
        content: r.content,
        score: Number(Math.min(0.99, score).toFixed(4)),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
