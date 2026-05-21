# 鹏洛客图鉴

万智牌（Magic: The Gathering）鹏洛客中文综合信息站。以人物为核心，集中展示每位鹏洛客的故事背景、时间线与所有印刷版卡牌。

## 技术栈

- **框架**：Next.js 16（App Router）
- **数据库**：PostgreSQL，ORM：Prisma
- **认证**：NextAuth.js v5（邮箱 + 密码）
- **UI**：Tailwind CSS v4 + Shadcn/ui
- **外部 API**：Scryfall（卡牌数据）、Tavily（网络搜索）、Anthropic Claude API（故事生成）

## 环境变量

在项目根目录创建 `.env.local`：

```env
# 数据库
DATABASE_URL="postgresql://..."

# NextAuth
AUTH_SECRET="..."          # 随机字符串，生产环境必填
AUTH_URL="http://localhost:3000"   # 生产环境改为实际域名

# AI 相关
ANTHROPIC_API_KEY="sk-ant-..."
ANTHROPIC_BASE_URL=""      # 可选，使用代理时填写
ANTHROPIC_MODEL=""         # 可选，默认 claude-sonnet-4-6

# 网络搜索
TAVILY_API_KEY="tvly-..."
```

## 首次初始化

```bash
# 安装依赖
npm install

# 推送数据库 schema
npx prisma db push

# 创建管理员账号
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=yourpassword npx tsx scripts/create-admin.ts
```

## 数据填充（全量）

```bash
# 第一步：从 Scryfall 抓取鹏洛客英文名/中文名列表 → scripts/data/planeswalkers.json
npm run fetch-pws

# 第二步：批量创建角色、导入卡牌、AI 生成故事和时间线、发布
npm run seed-pws

# 可选参数
npm run seed-pws -- --limit 5          # 只处理前 5 个（测试用）
npm run seed-pws -- --start "Jace Beleren"  # 从指定角色开始
```

## npm 脚本

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务器 |
| `npm run fetch-pws` | 抓取鹏洛客名单到 `scripts/data/planeswalkers.json` |
| `npm run seed-pws` | 批量填充所有鹏洛客数据（卡牌 + AI 故事 + 时间线） |
| `npm run recalc-colors` | 根据已入库卡牌重新计算所有角色的颜色 |

## 颜色计算规则

角色颜色由入库卡牌自动计算：

1. **精确同名**：找到与角色 `nameEn` 完全同名的鹏洛客类型卡，取其颜色
2. **DFC 回退**：若精确同名卡无颜色符号（双面牌背面），取所有鹏洛客类型卡颜色的并集
3. **无精确同名**：取并集
4. **无色**：颜色为空时补 `["C"]`（如卡恩、乌金）

修改规则后用 `npm run recalc-colors` 重新计算全库。

## 管理后台

访问 `/admin`（需管理员账号登录）。功能包括：

- 角色列表及发布状态管理
- 从 Scryfall 导入卡牌数据
- 触发 AI 生成/重新生成故事和时间线
- 编辑故事内容、时间线条目、基础信息
- 切换发布/草稿状态

## 目录结构

```
src/
  app/
    page.tsx                  # 首页图鉴
    planeswalker/[slug]/      # 角色详情页
    admin/                    # 管理后台
    api/admin/                # 管理 API（需 isAdmin）
    login/                    # 登录页
  components/
    planeswalker-grid.tsx     # 首页网格（含颜色筛选）
    planeswalker-sidebar.tsx  # 详情页侧边栏（含登录模块）
    card-list.tsx             # 卡牌列表（含分类筛选、去重）
    color-dot.tsx             # 颜色圆点标记
    markdown-content.tsx      # Markdown 渲染
  auth.ts                     # NextAuth 配置
scripts/
  fetch-planeswalkers.ts      # 抓取鹏洛客名单
  seed-planeswalkers.ts       # 批量填充数据
  recalc-colors.ts            # 重算角色颜色
  create-admin.ts             # 创建管理员账号
prisma/
  schema.prisma               # 数据库模型
```

## 注意事项

- 卡牌图片来自 Scryfall（`normal` 规格，488×680 px），使用须遵守 [Scryfall 图片政策](https://scryfall.com/docs/api)
- AI 生成的故事为中文整合内容，管理员审核时注意专有名词应与万智牌官方中文译名一致
- Tavily 为付费 API，每次 `seed-pws` 或手动触发故事生成都会消耗配额
