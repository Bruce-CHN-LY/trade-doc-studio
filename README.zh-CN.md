# 外贸单证工作台 · Export Doc Studio

[English](README.md) | **简体中文**

> 轻量级离线外贸出口单证与订单档案桌面工具，面向未来可扩展为集成业务流程与 CRM 的完整外贸 ERP 系统。

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20(ARM64%20%2B%20Universal)-245BD8)
![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202%20%2B%20SQLite-192E40)
![UI](https://img.shields.io/badge/Frontend-Vanilla%20HTML%2FCSS%2FJS%20%2B%20Lucide-20866B)
![Status](https://img.shields.io/badge/Status-v0.1.2%20Built-059669)

---

v0.1.2 修复了订单编辑页「商品明细」行末 `…` 按钮点击报错的问题，现可正常打开商品详情弹窗填写 HS 编码、产品图片、箱号/净重/毛重与单箱长宽高，并支持存为常用商品、复制行及删除后撤销；同时将三列尺寸网格与撤销按钮样式改为 CSS 类，兼容桌面打包 CSP 策略。

## 下载与安装

| 设备 | 直接下载 v0.1.2 |
| --- | --- |
| 搭载 Apple 芯片的 Mac（M 系列） | [macOS ARM64 · DMG](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-macos-arm64.dmg) |
| Intel Mac 或需要兼容两种芯片的 Mac | [macOS Universal · DMG](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-macos-universal.dmg) |
| Windows x64 | [EXE](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-windows-x64.exe) · [MSI](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/Export-Doc-Studio-0.1.2-windows-x64.msi) |

在 Mac 的苹果菜单中打开“关于本机”，查看芯片或处理器。退出旧版，打开 DMG，把 **Export Doc Studio** 拖入“应用程序”。首次使用时选择独立的数据目录，升级后如需重新选择，请指向原来的数据目录。

Windows 用户可直接运行 EXE。批量部署可选 MSI。

这些安装包未使用商业证书签名，macOS 版本未经 Apple 公证。系统可能会显示安全提示。请核对下载来源与 [SHA-256](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/download/v0.1.2/SHA256SUMS.txt) 校验值。

[发行说明](https://github.com/Bruce-CHN-LY/trade-doc-studio/releases/tag/v0.1.2)

## 项目简介

**外贸单证工作台（Export Doc Studio）** 是一套专为外贸出口业务打造的轻量级离线桌面应用，基于 **Rust + Tauri 2 + SQLite（bundled）+ 原生 HTML/CSS/JS** 构建（零重型前端框架、零外部联网依赖）。

核心目标是解决外贸日常制单中的重复录入、格式不统一、历史单据被主数据误改、以及合同与报关附件散落各处的问题：在同一笔订单中复用参数，一键联动生成 **报价单（QT）、形式发票（PI）、商业发票（CI）、装箱单（PL）**，并以“一单一档”的真实硬盘目录结构统一管理合同与报关资料。

未来在现有单证与订单档案核心之上，计划进一步接入 **业务流程（审批流 / 采购与出运履约流）** 与 **CRM（线索、客户跟进、商机与售后管理）**，逐步演化为一套轻量化、本地可控的 **完整外贸 ERP 系统**。

## 当前已实现功能（v0.1.2）

- **纯净空白开箱初始化**
  - 不包含任何预置示例企业、客户、商品、订单、Logo、公章或签名。
  - 构建脚本 `build.mjs` 内置安全门禁，自动拦截任何禁止词或示例资源泄漏。
- **程序与数据分离架构**
  - 首次启动可自选独立数据总目录（如 `D:\外贸订单档案\` 或云盘同步目录），升级或卸载软件不会丢失业务数据。
  - `database.sqlite`：集中存储企业库、客户库、商品库、订单索引、附件索引与系统设置。
  - `assets/`：独立资源目录。
  - `YYYY/YYYY-MM-DD_合同号_客户名/`：每笔订单对应真实硬盘子文件夹，自动生成 `01_单证文件/`、`02_客户合同/`、`03_报关资料/`、`04_其他附件/` 及独立 `order.json` 快照。
- **首页分流与订单全周期管理**
  - 首页提供「新建空白订单」「引用旧单新建（不复制旧合同/旧附件）」「继续最近订单」「订单管理」及独立三库入口。
  - 支持 5 阶段订单状态管理：`报价中 → 已签约 → 待出货 → 已报关 → 已完结`，支持按状态筛选、关键词检索与一键打开系统文件管理器中的订单文件夹。
- **主数据与订单编辑分离（快照冻结机制）**
  - 企业信息与客户资料统一在 **企业库 / 客户库** 维护，不在订单编辑页重复铺开填写。
  - 订单编辑页仅保留「选择企业 / 选择客户」下拉（旁置 `管理` / `+ 新建` 快捷按钮），装运区提供可选「本次临时收货地址」（仅本单有效，不污染客户库）。
  - 保存订单时自动冻结完整的企业快照（`firmSnapshot`）与客户快照（`customerSnapshot`）；日后修改主库不会串改历史单据，发现漂移时提示并支持手动同步。
- **四单实时联动与多格式原生导出**
  - 一套参数联动生成并实时 A4 预览 **QT / PI / CI / PL**，支持自动分页、标题单行防换行、动态 HS 编码列与 QT/PI 产品图列；点击商品行末 `…` 可补充编辑 HS 编码、产品图、箱号、净重/毛重与单箱长宽高，并支持存为常用商品、复制行及删除撤销。
  - **多格式导出**：打印 / PDF、原生可编辑 Word（`.docx` 及四单 ZIP）、原生含公式 Excel（`.xlsx` 及四单合一工作簿）、整单资料打包（`.zip`，含 `order.json` + 4 份 Word + 四单合一 Excel + 全部附件）、整库 JSON 备份恢复与旧版四单参数 Excel 导入。
  - 桌面版接入原生「另存为」对话框并记住上次导出目录，提供可选开关「导出时顺手归档一份到本单 `01_单证文件/`」。
- **企业抬头、多币种定价与外观定制**
  - 企业库支持独立 Logo、代理企业英文名、独立电子公章与授权人签名（可分别开关）、完整银行信息（含 `Beneficiary Add.` 与 `Bank Add.`）、中英文任选页脚地址。
  - 商品库支持默认币种单价 + 其他币种自定义固定单价（优先采用精确价），未填写币种按参考汇率表（以 `1 USD` 为基准）自动折算兜底。
  - 内置 6 套预设配色 + 自定义双色 + 首页实时微缩 A4 样张，支持同步或独立切换整个软件界面配色并保存自定义预设。
- **制单校验与 `DRAFT` 控制**
  - 默认正式版（无 `DRAFT` 标记）；在单证编辑区内提供明确 `DRAFT` 勾选框，并与预览栏胶囊开关双向联动。
  - 单号支持手动填写与单个 / 全部自动生成；内置常用贸易术语、付款方式、交货期与报价备注模板。
  - 出单前一致性防错提醒：币种与报价备注冲突（支持一键修复）、日期倒挂、毛重低于净重、HS 编码格式校验、收款账号掩码提醒。
  - 运费 / 保险费 / 折扣按需填写显示，仅填运费时单证显示整体运费。
- **订单档案附件管理**
  - 四分类拖拽上传（`01_单证文件` / `02_客户合同` / `03_报关资料` / `04_其他附件`），支持图片与 PDF 在线预览、另存为及删除；桌面版直接读写硬盘真实文件，浏览器预览模式自动回退至 IndexedDB。
- **双平台自动构建**
  - 通过 GitHub Actions 自动产出 **Windows（`.exe` / `.msi`）** 与 **macOS Apple Silicon 专用版与通用版（`.dmg`）** 安装包。

## 未来规划：演进为完整外贸 ERP 系统

当前版本已夯实 **“主数据（企业/客户/商品）+ 单证引擎 + 订单档案”** 的核心底座，后续计划按模块渐进接入：

1. **业务流程与审批流（Workflow Engine）**
   - 报价审核、合同审批、用章授权、备货与验货节点、出运与报关交接清单、操作日志与状态流转门禁。
2. **客户关系管理（CRM）**
   - 线索池与来源追踪、客户分级与标签、跟进记录与提醒、商机/询盘到报价单的一键转化、成交与复购分析。
3. **进销存与履约协同（ERP 扩展）**
   - 采购订单（PO）、供应商管理、库存台账、混装箱与分批出货余额追踪、应收应付/收汇水单核销与利润核算。
4. **效率与多语言增强**
   - 客户/商品库 Excel 批量导入导出、Excel 内嵌产品图、可选联网参考汇率同步（离线沿用本地值）、多语固定表头词典（如 EN+ZH / EN+RU / EN+ES）。

## 技术栈与目录结构

```text
trade-doc-studio/
├── build.mjs                  # 单文件构建与零示例数据安全门禁
├── src/
│   ├── app.html               # 主界面骨架与严格离线 CSP（仅放行 Tauri IPC）
│   ├── screen.css / paper.css # 工作台界面样式（:root 动态换肤）与 A4 单证打印样式
│   ├── utils.js               # 金额英文大写等纯工具函数
│   ├── tauri-bridge.js        # 桌面端（Tauri 2 IPC）与浏览器模式统一适配层
│   ├── idb.js                 # 附件存储适配层（桌面真实目录+SQLite / 浏览器 IndexedDB）
│   ├── editor.js              # 三库管理、分离式选择器、快照冻结、DRAFT 与参数校验
│   ├── home.js                # 首页分流、订单管理、外观微缩预览、订单档案与整单 ZIP 打包
│   ├── preview.js             # 四单实时 A4 预览、自动分页与跨字段一致性检查
│   ├── docx.js                # 原生可编辑 Word (.docx) 生成
│   ├── xlsx_export.js         # 原生含公式 Excel (.xlsx) 生成
│   └── files.js               # 数据归一化、JSON 备份恢复与旧版参数 Excel 导入
├── src-tauri/
│   ├── Cargo.toml             # tauri 2、tauri-plugin-dialog、rusqlite (bundled)
│   ├── tauri.conf.json        # 应用元数据、窗口配置与打包目标
│   ├── capabilities/          # Tauri 2 最小权限配置
│   ├── icons/                 # 跨平台应用图标
│   └── src/lib.rs             # SQLite 读写、真实订单文件夹、路径安全校验与原生对话框命令
├── tests/e2e.mjs              # Playwright 全流程端到端测试
└── .github/workflows/build.yml # Windows + macOS ARM64 / 通用版 CI 自动构建
```

## 本地开发与云端出包

```bash
npm install
npm run build        # 构建 dist/index.html 并执行零示例数据检查
npm run test:e2e     # 运行 Playwright E2E 测试（需本机安装 Playwright/Chromium）

# 如本机已安装 Rust 与 Tauri 环境：
npx tauri icon src-tauri/icons/app-icon.png
npx tauri dev
```

推送到 `main` 分支或打 `v*` 标签会自动触发 GitHub Actions 构建：
- `windows-latest` → `.exe`（NSIS）/ `.msi`
- macOS → Apple Silicon 专用及通用 `.dmg`（Apple Silicon + Intel）。默认使用 `macos-latest`，手动触发时可选 `macos-15-intel`。CI 会检查两个程序的 CPU 架构。

## 数据安全提示

- 本应用为严格离线设计，CSP 禁止一切外部网络请求，仅放行本地 Tauri IPC。
- 请勿将 `database.sqlite`、JSON 整库备份、`order.json` 或包含真实银行账号、SWIFT、公章及签名图片的业务附件提交到任何 Git 仓库。

## [Contributors](https://github.com/Bruce-CHN-LY/trade-doc-studio/graphs/contributors)

项目由 [Bruce](https://github.com/Bruce-CHN-LY) 维护，以下 AI 助手参与辅助开发：

- **[OpenAI Codex](https://openai.com/codex/)** — 早期交互原型设计与实现。
- **[Google Gemini](https://gemini.google.com/) / Antigravity（Google DeepMind）** — Tauri 2 / Rust / SQLite 桌面架构搭建、前端重构、E2E 测试、双平台 CI/CD 与文档编写。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
