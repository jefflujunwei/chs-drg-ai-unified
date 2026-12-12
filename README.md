# CHS-DRG 支付管理与全院精细化运营 AI 协同一体化平台 V3.0

> **建设标杆**：中国人民解放军海军军医大学第三附属医院（杨浦院区 / 嘉定院区，支持在「机构与品牌配置」中 10 秒零代码实时换标任意医院与院区）  
> **线上演示**：https://drg.daoyaotu.cn（统一应用门户：https://drg.daoyaotu.cn/portal · 独立 MySQL 8.4 + Redis + Nginx HTTPS）  
> **软测基线**：完整覆盖 **95 项软件功能性确认测试指标（`npm run verify:95` 实测 `32/32 PASS`）**、纯内网零外网 CDN 离线打包、兼容万达信息 6001 实时接口规范 V3.0（`POST /zfjg/prior/drgyjpt`）。

---

## 一、V3.0 全量能力矩阵（8 大核心业务系统 + 6 大全屏指挥大屏 + 专科看板）

本平台采用 **前后端彻底分离（Vue 3 + TypeScript + Element Plus + ECharts / Node.js 22 + Express）+ 独立 MySQL 8.4.5 数据库（80 张 InnoDB 表，内置本地免装库 SQLite 双模切换）+ Redis 缓存**，原生代码级深度融合了三大体系：

1. **DRG 支付管理系统（95 项软测全闭环，46 张核心表）**
2. **AI 智能监管与运营协同中心（8 大智能体 + 双线审核 + DRG 2.0 预分组 + 云影像 + 向量库，24 张表）**
3. **医院精细化运营绩效与指挥大屏体系（全成本核算与分组器 + C01–C06 耗材控费 + 重点病种预算 + 国考与 10 大单病种 + 全院经济运营 + 五官科交班 + 6 大深蓝全屏指挥大屏，10 张扩展表）**

### 统一应用门户 16 卡矩阵（`/portal`）

| 板块 | 核心模块 / 大屏 | 入口路由 | 核心亮点 |
| :--- | :--- | :--- | :--- |
| **核心业务 1** | **AI 智能监管与运营协同** | `/index`, `/contest/*` | 五阶闭环首页、8 大智能体全景中枢、病例双线 AI 审核与 4 步证据链、DRG 2.0 预分组沙盘、256 病组 14 类费用画像、三大药械目录、DICOM 双屏云影像、9 套中文 PDF 报告、RAG 政策向量库 |
| **核心业务 2** | **DRG 精细化运营分析** | `/drg-ops/cockpit` | 院区/险种/扣国谈新优药吸顶上下文条、支付率仪表盘 + 渐变财务卡 + 三环图、院/科/组/病种穿透、在院监测、三本全口径病例台账（入组/未入组含原因/不适用除外分类） |
| **核心业务 3** | **DRG 全成本核算与分组器** | `/drg-ops/cost-accounting` | 10 大医院全成本要素测算（含财政基本拨款开关）、**DRG 收入端 × 成本端双维四象限矩阵**（识别隐性亏本病组）、MDC/ADRG/DRG/ICD 目录维护与交互式在线分组测试引擎 |
| **核心业务 4** | **DRG 耗材精细化控费** | `/drg-ops/consumables` | **C01–C06 六大类医用耗材**结构与同期对比、科室/诊疗组病种耗材均次费透视矩阵、TOP 耗材排行与 **“去年未使用新增耗材（不剔除/剔除/仅看新增）”** 专项筛查 |
| **核心业务 5** | **双质控与医保结算清单上报** | `/emr-qc/*`, `/setl-qc/*`, `/setl-upload/*` | 病案首页实时质控、抽样互查、同屏双文书质控、结算清单多节点审核与归档、**数据采集规则配置 CRUD**、多院区医保局 4101A/4102/4103 上报与冲销工单 |
| **核心业务 6** | **医保智能审核与飞检自查** | `/smart-audit/*` | HIS/EMR 实时红黄绿三色拦截仿真、万达 6001 实时接口、在院预警与限定自费知情单、违规申诉复核、六大领域全国飞检共享库与自查自纠闭环 |
| **核心业务 7** | **综合绩效管理（国考/单病种）** | `/perf/national-exam` | 公立医院国考预估总分（`931.95` 分）与 4 维得分雷达、24 项考核/监测指标在线填报审定、国家 10 大重点单病种质量监测与 DRG 服务能力分析 |
| **核心业务 8** | **全院经济运营管理** | `/econ-ops/overview` | 全院/分院区门急住收入预算时间进度、**DRG 与非 DRG 双轨预算执行对比**、收入五维结构（单列国谈药）、科主任汇总表与床位手术效率监控 |
| **大屏与看板** | **6 大全屏深蓝指挥大屏 + 专科看板** | `/bigscreen/*`, `/clinical/ent-handover`, `/drg-ops/key-diseases` | ① DRG 智能运营指挥大屏（叠加 AI 实时归因）；② 绩效管理指挥大屏；③ 住院运行指挥大屏；④ 经济运营指挥大屏；⑤ 急诊运营指挥大屏；⑥ 急诊业务实时大屏（I–V 级分诊 + 创伤/胸痛/卒中绿色通道）；⑦ 五官科双栏实时交班电子白板；⑧ 年度重点病种预算与 9 档同比/居保同比 |

---

## 二、目录结构

```text
drg-ai-unified/
├── frontend/                   # Vue 3.5 + TypeScript + Vite + Element Plus + ECharts（零外部 CDN）
│   ├── public/images/          # CHS 冰蓝 3D 智慧医疗登录主视觉图
│   └── src/
│       ├── views/LoginView.vue # CHS 中国医疗保障 3D 毛玻璃登录页
│       ├── views/PortalView.vue# V3.0 16卡统一应用门户中心
│       ├── layout/MainLayout.vue # 可拖拽/折叠/隐藏侧边栏 + 6大业务域切换器 + 6大屏快捷下拉 + 页签收敛 + 小护/分组助手
│       ├── views/ai/           # AI 智能监管与运营协同 17 个核心视图
│       ├── views/drgOps/       # DRG 运营、全成本与分组器、C01-C06 耗材、重点病种预算（12 视图）
│       ├── views/hospitalOps/  # 综合绩效(国考/单病种)、全院经济运营、五官科交班白板（3 视图）
│       ├── views/bigscreen/    # 6 大全屏深蓝科技风指挥大屏
│       └── views/{emrQc,setlQc,setlUpload,smartAudit,system,embed}/ # 双质控、上报、智能审核、RBAC 与品牌配置
├── backend/                    # Node.js 22 + Express + TypeScript 统一 API 服务
│   └── src/
│       ├── db/                 # 80 张 MySQL 8.4.5 & SQLite 双模表结构（schema + aiSchema + p0Schema + p2Schema）
│       ├── engines/            # 10 大业务引擎（DRG分组/预分组/质控/双线审核/智能体/RAG/PDF/Excel）
│       ├── modules/            # DRG 支付 + P0 精益运营 + 全院绩效经济大屏 API（/api/* + /zfjg/prior/*）
│       ├── aiRoutes/           # AI 智能监管协同与动态品牌配置 API（/prod-api/*）
│       └── scripts/verify-95-items.ts # 95 项软测全自动回归校验套件
├── database/
│   ├── init-mysql.sql          # 自动导出的独立 MySQL 8.4.5 完整 80 表建库建表脚本
│   └── README.md               # MySQL 8.4.5 初始化与双模切换说明
├── deploy/                     # Docker Compose、Nginx、Dockerfile、Windows/Linux 一键脚本
└── docs/                       # 项目经理完整交付文档（总览、95项软测报告、验收演示指引、部署手册、融合对比）
```

---

## 三、快速启动与独立 MySQL 生产部署

### 方式 1：Docker Compose 一键拉起（独立 MySQL 8.4.5 + Redis + 后端 + Nginx）
```bash
cd deploy
docker compose up -d --build
```

### 方式 2：连接已有独立 MySQL 8.4.5 服务器（医院内网双机分离）
1. 在 MySQL 8.4.5 导入 80 表脚本：`mysql -h <MYSQL_HOST> -u root -p < database/init-mysql.sql`
2. 配置 `backend/.env`（`DB_TYPE=mysql`、`MYSQL_DATABASE=drg_ai_unified`、`REDIS_ENABLED=true`）
3. 构建并启动后端：`cd backend && npm install && npm run build && node dist/index.js`（首次启动自动检测并灌入 80 表演示数据）
4. 构建前端静态包：`cd frontend && npm install && npm run build`，按 `deploy/nginx.conf` 配置反向代理（需同时代理 `/api/`、`/prod-api/`、`/zfjg/`）。

### 方式 3：Windows 单机免装库一键演示
双击运行 `deploy/start-windows.bat`（自动切换内置 SQLite 持久化双模库，访问 `http://127.0.0.1:9019/index` 或 `/portal`）。

### 一键自动化 95 项软测回归校验
```bash
cd backend
npm run verify:95
# 预期输出：=== 95项全覆盖接口回归验证全部通过：32/32 PASS ===
```

---

## 四、默认内置 RBAC 体验与软测账号

| 账号 | 密码 | 角色 | 开放范围与推荐场景 |
| :--- | :--- | :--- | :--- |
| **`drg_test`** | **`WsWonders.300168`** | 软测业务测试员 | **软测验收首选**：开放全部 8 大模块与 95 项软测闭环 + V3.0 全部门户与大屏 |
| **`aijg`** | **`Wonders.3001680`** | 医保AI智能监管专员 | **高管/AI 演示首选**：开放全量 AI 智能体协同 + DRG + 全院运营门户与 6 大屏 |
| **`admin`** | **`Admin@2026`** | 信息科系统管理员 | 全量功能 + 用户/角色/菜单 RBAC + 机构与品牌动态配置（`/system/branding`） |
| **`ybb_auditor`** | **`Drg@2026`** | 医保办审核员 | AI 协同 + DRG 运营 + 清单终审上报 + 违规申诉复核 + 绩效经济 |
| **`coder_zhang`** | **`Drg@2026`** | 病案编码质控员 | AI 协同 + DRG 运营 + 病案首页质控 + 结算清单初审 |
| **`doctor_li`** | **`Drg@2026`** | 临床医师（肝外一科） | 本科室数据隔离权限演示 + 在院预分组 + 实时审核拦截 + 五官科/临床看板 |
| **`engineer_wang`** | **`Drg@2026`** | 上报服务工程师 | 清单质控 + 医保局多院区接口联调与异常工单处理 |
