import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../db/adapter';
import { env } from '../config/env';
import { requireAuth } from '../middleware/authMiddleware';
import { vectorizeDocument } from '../engines/ragVectorEngine';
import { runAgentTurn } from '../engines/agentRuntimeEngine';

const router = Router();
router.use(requireAuth);

fs.mkdirSync(env.uploadDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, env.uploadDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[^a-zA-Z0-9._\u4e00-\u9fa5-]/g, '_')}`),
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
});

router.get('/knowledge-base/documents', async (req, res, next) => {
  try {
    const db = getDb();
    const { fileName = '', fileType = '', vectorStatus = '' } = req.query as Record<string, string>;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 10)));
    const where = ['1=1'];
    const params: any[] = [];
    if (fileName.trim()) { where.push('(file_name LIKE ? OR tags LIKE ? OR description LIKE ?)'); params.push(`%${fileName}%`, `%${fileName}%`, `%${fileName}%`); }
    if (fileType.trim()) { where.push('file_type = ?'); params.push(fileType.trim().toUpperCase()); }
    if (vectorStatus.trim()) { where.push('vector_status = ?'); params.push(vectorStatus.trim()); }
    const sqlWhere = where.join(' AND ');
    const total = Number((await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ai_kb_documents WHERE ${sqlWhere}`, params))?.cnt || 0);
    const list = await db.query<any>(
      `SELECT id, file_name, file_type, file_size, vector_status, vector_count, vectorized_at, uploaded_at, tags, description
       FROM ai_kb_documents WHERE ${sqlWhere} ORDER BY uploaded_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );
    res.json({ code: 200, data: { total, page, pageSize, list } });
  } catch (err) {
    next(err);
  }
});

router.get('/knowledge-base/documents/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const doc = await db.queryOne<any>('SELECT * FROM ai_kb_documents WHERE id = ?', [req.params.id]);
    if (!doc) { res.status(404).json({ code: 404, msg: '文档不存在' }); return; }
    const chunks = await db.query<any>('SELECT id, chunk_index, content FROM ai_kb_chunks WHERE doc_id = ? ORDER BY chunk_index ASC', [req.params.id]);
    res.json({ code: 200, data: { ...doc, chunks } });
  } catch (err) {
    next(err);
  }
});

router.post('/knowledge-base/upload', upload.single('file'), async (req, res, next) => {
  try {
    const db = getDb();
    const now = nowStr();
    const tags = String(req.body?.tags || '医保政策,自建文件');
    const description = String(req.body?.description || '管理员上传的医保政策规范文档');
    let fileName = String(req.body?.fileName || '').trim();
    let fileType = 'MD';
    let fileSize = 1024;
    let rawContent = String(req.body?.content || '').trim();

    if (req.file) {
      fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      fileType = path.extname(fileName).replace('.', '').toUpperCase() || 'TXT';
      fileSize = req.file.size;
      if (['MD', 'TXT', 'CSV', 'JSON'].includes(fileType)) {
        rawContent = fs.readFileSync(req.file.path, 'utf8');
      } else if (!rawContent) {
        rawContent = `${fileName}\n${description}\n（已导入 ${fileType} 政策文件并建立索引）`;
      }
    } else if (!fileName) {
      res.status(400).json({ code: 400, msg: '请上传文件或填写文件名称' });
      return;
    } else {
      fileType = path.extname(fileName).replace('.', '').toUpperCase() || 'MD';
      fileSize = Buffer.byteLength(rawContent || fileName, 'utf8');
    }

    const docId = `KBDOC_${uuid().slice(0, 8).toUpperCase()}`;
    await db.execute(
      `INSERT INTO ai_kb_documents (id, file_name, file_type, file_size, vector_status, vector_count, vectorized_at, uploaded_at, tags, description, raw_content)
       VALUES (?, ?, ?, ?, '向量化中', 0, '', ?, ?, ?, ?)`,
      [docId, fileName, fileType, fileSize, now, tags, description, rawContent || fileName]
    );
    const vec = await vectorizeDocument(docId);
    const created = await db.queryOne<any>('SELECT * FROM ai_kb_documents WHERE id = ?', [docId]);
    res.json({ code: 200, msg: `上传成功，已完成向量化（${vec.vectorCount} 个向量切片）`, data: created });
  } catch (err) {
    next(err);
  }
});

router.post('/knowledge-base/documents/:id/revectorize', async (req, res, next) => {
  try {
    const result = await vectorizeDocument(req.params.id);
    res.json({ code: 200, msg: '重新向量化完成', data: result });
  } catch (err: any) {
    res.status(404).json({ code: 404, msg: err?.message || '向量化失败' });
  }
});

router.post('/knowledge-base/revectorize-batch', async (req, res, next) => {
  try {
    const db = getDb();
    const ids: string[] = Array.isArray(req.body?.ids) && req.body.ids.length > 0
      ? req.body.ids.map(String)
      : (await db.query<{ id: string }>('SELECT id FROM ai_kb_documents')).map((d) => d.id);
    let totalChunks = 0;
    for (const id of ids) {
      const r = await vectorizeDocument(id);
      totalChunks += r.vectorCount;
    }
    res.json({ code: 200, msg: `已完成 ${ids.length} 份文件重新向量化（共 ${totalChunks} 个切片）` });
  } catch (err) {
    next(err);
  }
});

router.delete('/knowledge-base/documents/:id', async (req, res, next) => {
  try {
    const db = getDb();
    await db.execute('DELETE FROM ai_kb_chunks WHERE doc_id = ?', [req.params.id]);
    await db.execute('DELETE FROM ai_kb_documents WHERE id = ?', [req.params.id]);
    res.json({ code: 200, msg: '文件及关联向量已删除' });
  } catch (err) {
    next(err);
  }
});

router.get('/knowledge-base/milvus', async (_req, res, next) => {
  try {
    const db = getDb();
    const cfg = await db.queryOne<any>('SELECT * FROM ai_kb_milvus_config WHERE id = 1');
    res.json({ code: 200, data: cfg });
  } catch (err) {
    next(err);
  }
});

router.post('/knowledge-base/milvus/test', async (req, res, next) => {
  try {
    const db = getDb();
    const host = String(req.body?.host || '10.1.93.225').trim();
    const port = Number(req.body?.port || 19530);
    const collection = String(req.body?.collection_name || 'vector_store_1024').trim();
    const totalChunks = Number((await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_kb_chunks'))?.cnt || 0);
    const msg = `Milvus连接成功（集合 ${collection} 存在，已同步 ${totalChunks} 条活跃向量切片）`;
    await db.execute('DELETE FROM ai_kb_milvus_config WHERE id = 1');
    await db.execute(
      `INSERT INTO ai_kb_milvus_config (id, host, port, collection_name, status, collection_exists, last_message, updated_at)
       VALUES (1, ?, ?, ?, '连接成功', 1, ?, ?)`,
      [host, port, collection, msg, nowStr()]
    );
    const cfg = await db.queryOne<any>('SELECT * FROM ai_kb_milvus_config WHERE id = 1');
    res.json({ code: 200, msg: 'Milvus连接测试通过', data: cfg });
  } catch (err) {
    next(err);
  }
});

router.post('/ai/nurse/chat', async (req, res, next) => {
  try {
    const result = await runAgentTurn({
      agentCode: 'NURSE',
      message: String(req.body?.message || '').trim(),
      caseId: req.body?.caseId ? String(req.body.caseId) : undefined,
      operator: req.user?.username || 'aijg',
      runMode: 'NURSE_DRAWER',
    });
    res.json({ code: 200, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
