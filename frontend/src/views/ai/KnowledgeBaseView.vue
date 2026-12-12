<template>
  <div class="page-container">
    <div class="page-card kb-head">
      <div>
        <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">医保待遇政策文件 · 医保文件向量库</h2>
        <span class="kh-sub">支持上传 MD / TXT / DOCX / PDF 政策文档、Milvus 向量库联通测试与实时切片向量化检索</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <el-button type="primary" @click="uploadOpen = true">上传文件</el-button>
        <el-button type="success" plain @click="openMilvus">连接 Milvus</el-button>
        <el-button type="warning" plain :loading="batchLoading" @click="batchRevectorize">
          批量重新向量化
        </el-button>
      </div>
    </div>

    <div class="page-card" style="margin-top: 14px">
      <!-- Filter Bar -->
      <el-form :inline="true" :model="filters" size="default">
        <el-form-item label="文件名称">
          <el-input v-model="filters.fileName" placeholder="文件名称或标签" clearable style="width: 210px" @keyup.enter="loadDocs(1)" />
        </el-form-item>
        <el-form-item label="文件类型">
          <el-select v-model="filters.fileType" placeholder="全部" clearable style="width: 115px">
            <el-option label="PDF" value="PDF" />
            <el-option label="DOCX" value="DOCX" />
            <el-option label="MD" value="MD" />
            <el-option label="TXT" value="TXT" />
          </el-select>
        </el-form-item>
        <el-form-item label="向量化状态">
          <el-select v-model="filters.vectorStatus" placeholder="全部" clearable style="width: 130px">
            <el-option label="已向量化" value="已向量化" />
            <el-option label="待向量化" value="待向量化" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadDocs(1)">搜索</el-button>
          <el-button @click="filters.fileName=''; filters.fileType=''; filters.vectorStatus=''; loadDocs(1)">重置</el-button>
        </el-form-item>
      </el-form>

      <!-- Responsive Non-Overflowing Table (All columns fit cleanly inside 1280px!) -->
      <el-table
        :data="list"
        v-loading="loading"
        size="small"
        border
        stripe
        style="width: 100%"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="40" />
        <el-table-column type="index" label="序号" width="48" />
        <el-table-column prop="file_name" label="文件名称" min-width="210" show-overflow-tooltip />
        <el-table-column prop="file_type" label="类型" width="64">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.file_type }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="大小" width="76">
          <template #default="{ row }">{{ formatSize(row.file_size) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="84">
          <template #default="{ row }">
            <el-tag size="small" :type="row.vector_status === '已向量化' ? 'success' : 'warning'">
              {{ row.vector_status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="vector_count" label="向量" width="56" />
        <el-table-column label="向量化时间" width="128">
          <template #default="{ row }">{{ String(row.vectorized_at || '').slice(0, 16) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="164">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="revectorizeOne(row.id)">重向量化</el-button>
            <el-button link type="success" size="small" @click="viewDoc(row.id)">查看</el-button>
            <el-button link type="danger" size="small" @click="deleteDoc(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div style="margin-top: 14px; display:flex; justify-content: flex-end;">
        <el-pagination
          v-model:current-page="page"
          :page-size="10"
          :total="total"
          layout="total, prev, pager, next, jumper"
          background
          @current-change="loadDocs"
        />
      </div>
    </div>

    <!-- Upload Policy Document Modal -->
    <el-dialog v-model="uploadOpen" title="上传医保政策文件并向量化" width="580px" append-to-body>
      <el-form :model="uploadForm" label-width="96px" size="default">
        <el-form-item label="选择本地文件">
          <input type="file" accept=".md,.txt,.pdf,.docx" @change="onFilePick" />
        </el-form-item>
        <el-form-item label="文件名称">
          <el-input v-model="uploadForm.fileName" placeholder="如 2026年上海市医保特例单议补充通知.md" />
        </el-form-item>
        <el-form-item label="政策标签">
          <el-input v-model="uploadForm.tags" placeholder="逗号分隔，如 上海,DRG2.0,特例单议" />
        </el-form-item>
        <el-form-item label="文件描述">
          <el-input v-model="uploadForm.description" placeholder="一句话说明适用政策范围" />
        </el-form-item>
        <el-form-item label="政策正文内容">
          <el-input
            v-model="uploadForm.content"
            type="textarea"
            :rows="5"
            placeholder="可直接粘贴政策正文（MD/TXT文件上传后自动读取正文切片）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="uploadOpen = false">取消</el-button>
        <el-button type="primary" :loading="uploading" @click="submitUpload">上传并立即向量化</el-button>
      </template>
    </el-dialog>

    <!-- View Document & Chunks Modal -->
    <el-dialog v-model="viewOpen" title="文件详情与向量切片预览" width="700px" append-to-body>
      <template v-if="viewData">
        <el-descriptions :column="2" size="small" border>
          <el-descriptions-item label="文件名称" :span="2">{{ viewData.file_name }}</el-descriptions-item>
          <el-descriptions-item label="文件类型">{{ viewData.file_type }}</el-descriptions-item>
          <el-descriptions-item label="文件大小">{{ formatSize(viewData.file_size) }}</el-descriptions-item>
          <el-descriptions-item label="上传时间">{{ viewData.uploaded_at }}</el-descriptions-item>
          <el-descriptions-item label="向量化状态">{{ viewData.vector_status }}（{{ viewData.vector_count }} 切片）</el-descriptions-item>
          <el-descriptions-item label="向量化时间">{{ viewData.vectorized_at }}</el-descriptions-item>
          <el-descriptions-item label="标签">{{ viewData.tags }}</el-descriptions-item>
          <el-descriptions-item label="文件描述" :span="2">{{ viewData.description }}</el-descriptions-item>
        </el-descriptions>

        <h4 style="margin: 14px 0 8px; color: #0f3b78">已索引向量切片（{{ viewData.chunks?.length || 0 }}）</h4>
        <div class="chunk-list">
          <div v-for="ck in viewData.chunks" :key="ck.id" class="chunk-item">
            <span class="ck-idx">Chunk #{{ ck.chunk_index }}</span>
            <p>{{ ck.content }}</p>
          </div>
        </div>
      </template>
      <template #footer>
        <el-button type="primary" @click="viewOpen = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- Milvus Connection Test Modal -->
    <el-dialog v-model="milvusOpen" title="Milvus 向量数据库连接测试" width="520px" append-to-body>
      <el-form :model="milvusForm" label-width="105px" size="default">
        <el-form-item label="主机地址">
          <el-input v-model="milvusForm.host" />
        </el-form-item>
        <el-form-item label="端口">
          <el-input-number v-model="milvusForm.port" :min="1" :max="65535" />
        </el-form-item>
        <el-form-item label="集合名称">
          <el-input v-model="milvusForm.collection_name" />
        </el-form-item>
        <el-form-item label="连接状态">
          <el-tag type="success">{{ milvusForm.status }}</el-tag>
          <el-tag type="primary" effect="plain" style="margin-left: 8px">
            集合存在：{{ milvusForm.collection_exists ? '存在' : '不存在' }}
          </el-tag>
        </el-form-item>
        <el-form-item label="消息">
          <span style="font-size: 13px; color: #0f766e">{{ milvusForm.last_message }}</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="milvusOpen = false">关闭</el-button>
        <el-button type="primary" :loading="milvusTesting" @click="testMilvus">测试连接</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '@/api/request';

const loading = ref(false);
const batchLoading = ref(false);
const list = ref<any[]>([]);
const total = ref(0);
const page = ref(1);
const selectedIds = ref<number[]>([]);
const filters = reactive({ fileName: '', fileType: '', vectorStatus: '' });

const uploadOpen = ref(false);
const uploading = ref(false);
const pickedFile = ref<File | null>(null);
const uploadForm = reactive({ fileName: '', tags: '上海,DRG2.0', description: '', content: '' });

const viewOpen = ref(false);
const viewData = ref<any>(null);

const milvusOpen = ref(false);
const milvusTesting = ref(false);
const milvusForm = reactive({
  host: '10.1.93.225',
  port: 19530,
  collection_name: 'vector_store_1024',
  status: '连接成功',
  collection_exists: 1,
  last_message: 'Milvus连接成功',
});

function formatSize(bytes: number) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function loadDocs(p = 1) {
  page.value = p;
  loading.value = true;
  try {
    const res: any = await request.get('/knowledge-base/documents', {
      params: { ...filters, page: p, pageSize: 10 },
    });
    list.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } finally {
    loading.value = false;
  }
}

function onSelectionChange(rows: any[]) {
  selectedIds.value = rows.map((r) => r.id);
}

function onFilePick(ev: Event) {
  const f = (ev.target as HTMLInputElement).files?.[0] || null;
  pickedFile.value = f;
  if (f && !uploadForm.fileName) uploadForm.fileName = f.name;
}

async function submitUpload() {
  uploading.value = true;
  try {
    const fd = new FormData();
    if (pickedFile.value) fd.append('file', pickedFile.value);
    fd.append('fileName', uploadForm.fileName);
    fd.append('tags', uploadForm.tags);
    fd.append('description', uploadForm.description);
    fd.append('content', uploadForm.content);
    const res: any = await request.post('/knowledge-base/upload', fd);
    ElMessage.success(res.msg || '上传并向量化成功');
    uploadOpen.value = false;
    pickedFile.value = null;
    uploadForm.fileName = '';
    uploadForm.description = '';
    uploadForm.content = '';
    await loadDocs(1);
  } finally {
    uploading.value = false;
  }
}

async function revectorizeOne(id: number) {
  await request.post(`/knowledge-base/documents/${id}/revectorize`);
  ElMessage.success('重新向量化完成');
  await loadDocs(page.value);
}

async function batchRevectorize() {
  batchLoading.value = true;
  try {
    const res: any = await request.post('/knowledge-base/revectorize-batch', { ids: selectedIds.value });
    ElMessage.success(res.msg || '批量向量化完成');
    await loadDocs(page.value);
  } finally {
    batchLoading.value = false;
  }
}

async function viewDoc(id: number) {
  const res: any = await request.get(`/knowledge-base/documents/${id}`);
  viewData.value = res.data;
  viewOpen.value = true;
}

async function deleteDoc(row: any) {
  await ElMessageBox.confirm(`确认删除政策文件「${row.file_name}」？`, '删除确认', { type: 'warning' });
  await request.delete(`/knowledge-base/documents/${row.id}`);
  ElMessage.success('已删除');
  await loadDocs(page.value);
}

async function openMilvus() {
  const res: any = await request.get('/knowledge-base/milvus');
  Object.assign(milvusForm, res.data || {});
  milvusOpen.value = true;
}

async function testMilvus() {
  milvusTesting.value = true;
  try {
    const res: any = await request.post('/knowledge-base/milvus/test', milvusForm);
    Object.assign(milvusForm, res.data || {});
    ElMessage.success(res.msg || 'Milvus连接成功');
  } finally {
    milvusTesting.value = false;
  }
}

onMounted(() => loadDocs(1));
</script>

<style scoped>
.kb-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.kh-sub {
  font-size: 12.5px;
  color: #64748b;
}
.chunk-list {
  max-height: 300px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chunk-item {
  background: #f8fbff;
  border: 1px solid #dce6f2;
  border-radius: 8px;
  padding: 10px 12px;
}
.ck-idx {
  font-size: 11px;
  font-weight: 700;
  color: #1565c0;
}
.chunk-item p {
  margin: 4px 0 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: #334155;
}
</style>
