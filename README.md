# CHS-DRG 支付管理与 AI 智能监管运营协同一体化平台 V2.0

> **架构模式**：彻底前后端分离（Vue 3 + TypeScript + Element Plus + ECharts / Node.js + Express + TypeScript）+ **独立 MySQL 8.4.5 数据库**（同时内置本地免装库 SQLite 双模切换，便于离线快速演示）+ 可选 Redis / Milvus / 私有化 OpenAI 兼容大模型。  
> **一体化融合**：将 **DRG 支付管理系统 V1.0**（5 大模块 32 个视图 + 万达 6001 实时接口 + RBAC）与 **DRG-AI 智能监管与运营协同平台**（14 大模块 + 8 大智能体指挥中枢 + 上海 DRG 2.0 确定性预分组 + 双线审核 + 云影像比较 + 政策向量库）按**方案 A 原生代码级深度融合**，统一登录认证、视觉样式、分组菜单与全量 70 张 MySQL 关系表。

---

## 一、核心能力矩阵（7 大业务域 / 49 个功能页面）

| 业务域 | 核心功能模块 |
| :--- | :--- |
| **1. AI 智能监管与运营协同** | 监管运营五阶闭环首页、深空轨道智能体指挥中枢（8 大智能体）、AI 中枢多智能体协同对话、电子病历档案库与三栏病历工作台、病例双线 AI 审核与 4 步可审计依据链、上海 2025 DRG 2.0 预分组助手（5 步轨迹与 5 套替代方案推演）、DRG 多维病组画像（256 病组 + 14 类费用雷达下钻）、运营辅助决策三大药械目录（创新药 745 / 新优耗材 677 / 国谈药 761）、双屏 DICOM 云影像比较中心、9 套中文 PDF 专题报告中心、智能体协同任务台账、Agent 提示词配置与运行日志、【脑梗死】专项 ADRG 编码规则维护、医保政策 AI 助手（RAG 切片引用）、医保文件向量库（Milvus 联通） |
| **2. DRG 运营分析管理** | 在院管理与监测、DRG 运营驾驶舱、科室综合分析、病组综合分析、医疗组与医生分析、专题分析、综合查询与 Excel/PDF 导出、医保结算导入与核对、本地政策适配 |
| **3. 病案首页质控系统** | 第三方嵌入实时质控、首页问题检测、风险病例核查、病例抽样互查、同屏质控（病案/清单）、质控统计分析、病案质控规则设置 |
| **4. 医保结算清单质控系统** | 清单生成与审核、消息中心（批注提醒）、清单统计分析、清单归档管理、质控规则与流程设置 |
| **5. 医保结算清单上报服务** | 医保上报管理、医保局接口与多院区配置、全流程上传与异常工单、万达 6001 实时接口（`POST /zfjg/prior/drgyjpt`） |
| **6. 医保智能审核管理** | HIS/EMR 实时三色审核仿真、在院预警与事后扣款审核、违规单导入与申诉反馈、违规统计分析、审核规则与白名单管理、自查自纠与飞检共享库 |
| **7. 统一权限与全局助手** | CHS 中国医疗保障冰蓝 3D 毛玻璃登录页、统一 RBAC 用户/角色/菜单权限管理、顶部全局一键「小护助手」与「DRG 2.0 分组助手」抽屉 |

---

## 二、目录结构

```text
drg-ai-unified/
├── frontend/                   # Vue 3 + Vite + Element Plus + ECharts 统一离线前端
│   ├── public/images/          # 3D 智慧医疗冰蓝登录背景图
│   └── src/
│       ├── views/LoginView.vue # 1:1 复刻 CHS 中国医疗保障毛玻璃登录页
│       ├── layout/MainLayout.vue # 7 大业务域分组侧栏 + TagsView + 顶部 AI 助手
│       ├── views/ai/           # AI 智能监管与运营协同 17 个核心视图
│       └── views/{drgOps,emrQc,setlQc,setlUpload,smartAudit,system,embed}/ # DRG 支付 32 视图
├── backend/                    # Node.js + Express + TypeScript 统一 API 服务
│   ├── .env.example            # 独立 MySQL 8.4.5 / Redis / 大模型 / Milvus 环境模板
│   └── src/
│       ├── db/                 # 70 张 MySQL 8.4.5 & SQLite 双模表结构、适配器与全量初始化种子
│       ├── engines/            # 10 大业务引擎（DRG分组/预分组/质控/双线审核/智能体/RAG/PDF/Excel）
│       ├── modules/            # DRG 支付管理 6 大 API 模块（/api/* + /zfjg/prior/*）
│       └── aiRoutes/           # AI 智能监管与运营协同 9 大 API 模块（/prod-api/*）
├── database/
│   ├── init-mysql.sql          # 自动导出的独立 MySQL 8.4.5 完整 70 表建库建表脚本
│   └── README.md               # MySQL 建库、账号授权与切换说明
└── deploy/
    ├── docker-compose.yml      # MySQL 8.4.5 + Redis 7 + 后端 API + Nginx 前端四容器编排
    ├── nginx.conf              # 生产前后端分离 Nginx 反向代理配置
    ├── Dockerfile.backend      # 后端容器构建文件
    ├── Dockerfile.frontend     # 前端静态构建 + Nginx 容器文件
    ├── start-windows.bat       # Windows 一键本地构建与启动脚本
    └── deploy-linux.sh         # Linux 一键部署脚本
```

---

## 三、快速启动与独立 MySQL 生产部署

### 方式 1：Docker Compose 一键拉起「独立 MySQL 8.4.5 + Redis + 后端 + Nginx 前端」

```bash
cd deploy
docker compose up -d --build
```
启动完成后浏览器访问 `http://localhost/index`（MySQL 独立端口 `3306`，后端 API 端口 `9019`）。

### 方式 2：连接已有独立 MySQL 8.4.5 服务器（前后端分离部署）

1. 导入建库脚本：
   ```bash
   mysql -h <MYSQL_HOST> -u root -p < database/init-mysql.sql
   ```
2. 复制 `backend/.env.example` 为 `backend/.env` 并配置 `DB_TYPE=mysql` 及 MySQL 账号密码。
3. 构建并启动后端：
   ```bash
   cd backend && npm install && npm run build && node dist/index.js
   ```
4. 构建前端静态包并交由 Nginx（参考 `deploy/nginx.conf`）托管：
   ```bash
   cd frontend && npm install && npm run build
   ```

### 方式 3：Windows 本地免装 MySQL 快速体验

双击运行 `deploy/start-windows.bat`（未配置 `.env` 时默认自动切换本地 SQLite 双模演示库，端口 `9019`）：
- 访问地址：`http://127.0.0.1:9019/index`

---

## 四、默认内置体验账号

| 账号 | 密码 | 角色 | 开放范围 |
| :--- | :--- | :--- | :--- |
| `aijg` | `Wonders.3001680` | 医保AI智能监管专员 | 全量 AI 协同 + DRG 支付管理 |
| `drg_test` | `WsWonders.300168` | 软测业务测试员 | 全量 DRG 支付管理 + AI 协同 |
| `admin` | `Admin@2026` | 信息科系统管理员 | 全量功能 + RBAC 用户角色菜单配置 |
| `ybb_auditor` | `Drg@2026` | 医保办审核员 | AI 协同 + 运营分析 + 清单质控/上报 + 智能审核 |
| `coder_zhang` | `Drg@2026` | 病案编码质控员 | AI 协同 + 病案首页质控 + 清单质控 |
| `doctor_li` | `Drg@2026` | 临床医师 | AI 协同 + 在院监测 + 病案质控 + 智能审核 |
