# 蔚蓝档案风格 UI 设计系统

> 版本：v2.1
> 类型：通用设计系统参考 / 可复用组件库规范
> 适用范围：所有采用"清新蓝白 + 扁平卡片 + 锐利倾斜"风格的前端项目
> 参考来源：《蔚蓝档案》游戏 UI、社区复刻项目、本项目实际工程实践

> **v2.1 更新要点**：补齐深色模式令牌与适配清单（2.8）、背景氛围层（2.9）、字体加载与子集策略（2.2.1）；新增状态点 / 数值增减器 / 等宽信息块（3.7–3.9）、资源栏 / 代码块 / 滚动条 / 光标 / 回到顶部 / 对话气泡 / 立绘名牌 / 页脚（4.9–4.18）、自适应网格与长文排版（5.4–5.5）、主题切换模糊溶解（6.4）、玻璃拟态降级与深色落地流程（9.6–9.9）；令牌补充"语义命名 ↔ 颜色意象命名"对照表。

---

## 一、设计理念

### 1.1 核心原则

本设计系统以 **"清新、极简、高效、略有棱角"** 为核心，在克制的扁平化语言中，通过**统一的倾斜角**作为视觉签名，形成可被识别的界面性格。

### 1.2 设计关键词

| 关键词 | 含义                                                     |
| ------ | -------------------------------------------------------- |
| 清新   | 以青蓝为主色调，浅蓝与白色组合营造轻盈通透感             |
| 极简   | 扁平图标 + 圆角矩形 + 充足留白，无冗余装饰               |
| 高效   | 卡片式布局 + 清晰信息层级 + 一键直达操作                 |
| 棱角   | 按钮、编号片、名牌统一 `skewX(-10deg)`，形成全局识别符号 |
| 统一   | 颜色、圆角、阴影、缓动全部由令牌管理，不出现裸值         |
| 通透   | 固定氛围光晕 + 32px 网格底纹 + 毛玻璃层，构成"空气感"    |
| 可换肤 | 一套令牌支持浅色 / 深色双主题，切换靠覆盖变量而非改组件  |

### 1.3 适用场景

- 个人主页 / 作品集 / 博客
- 工具类 SaaS 后台
- 游戏化界面 / 二次元风格产品
- 任何需要"清爽 + 一点个性"的 Web 项目

---

## 二、设计令牌（Design Tokens）

所有视觉参数通过 CSS 变量在 `:root` 声明，组件只引用变量。**改一处即可全局换肤**。

### 2.1 色彩令牌

#### 基础中性色

| 变量                     | 推荐值    | 用途                 |
| ------------------------ | --------- | -------------------- |
| `--color-bg-white`       | `#FFFFFF` | 卡片背景、主要面板   |
| `--color-bg-light`       | `#FAFAFA` | 页面底色             |
| `--color-bg-soft`        | `#F5F5F5` | 次级背景             |
| `--color-border`         | `#EDEDED` | 分割线、默认边框     |
| `--color-border-strong`  | `#D4D4D4` | 强调边框、禁用态描边 |
| `--color-text-primary`   | `#1F1F1F` | 标题文字             |
| `--color-text-body`      | `#404040` | 正文                 |
| `--color-text-secondary` | `#737373` | 次级文字             |
| `--color-text-disabled`  | `#A3A3A3` | 禁用文字             |

#### 品牌主色（推荐青蓝系）

| 变量                     | 推荐值    | 用途                     |
| ------------------------ | --------- | ------------------------ |
| `--color-primary`        | `#21a5e3` | 主题色、主按钮、强调元素 |
| `--color-primary-hover`  | `#0E7AE0` | 主按钮悬停               |
| `--color-primary-active` | `#0B6BC5` | 主按钮按下               |
| `--color-primary-light`  | `#ABD7FF` | 进度填充、次级描边、辅助 |
| `--color-primary-alt`    | `#BEC0EC` | 次级装饰、背景氛围球     |
| `--color-accent`         | `#4454F8` | 特殊强调、渐变末端       |

> **换肤提示**：主色只需替换 `--color-primary / hover / active / light` 四值，即可保持整站一致。上述推荐值偏向青蓝，替换为紫色系、橙色系同样适用。

**命名对照（重要）**：本系统推荐"语义角色命名"（`primary-light` / `primary-alt` / `accent`），因为它更通用、换肤时不必改语义。但部分参考实现习惯用"颜色意象命名"。两者等价，**同一项目内必须统一**，不要混用：

| 语义角色命名（推荐）  | 参考实现常见别名 | 值（浅色） | 语义                 |
| --------------------- | ---------------- | ---------- | -------------------- |
| `--color-primary-light` | `--color-blue-light` | `#ABD7FF` | 浅主色、渐变端点     |
| `--color-primary-alt`   | `--color-periwinkle` | `#BEC0EC` | 次级装饰、氛围球     |
| `--color-accent`        | `--color-orchid`     | `#4454F8` | 特殊强调、渐变末端   |

> 迁移建议：优先保留语义命名；若沿用别名，在 `:root` 里补一行映射（`--color-primary-light: var(--color-blue-light);`），让新旧代码都能跑。

#### 功能色

| 变量              | 推荐值    | 用途         |
| ----------------- | --------- | ------------ |
| `--color-danger`  | `#F21B28` | 错误、警告   |
| `--color-success` | `#169B5B` | 成功状态     |
| `--color-warning` | `#FFD84D` | 星级、稀有度 |

#### 半透明叠加（语义色）

主色在半透明状态下作为"浅底"大量出现，是全局视觉语言的重要组成：

| 场景           | 推荐叠加值                                               |
| -------------- | -------------------------------------------------------- |
| Chip 标签底色  | `rgba(18, 138, 250, .09)`                                |
| 图标按钮悬停底 | `rgba(63, 86, 140, .08)`                                 |
| 状态点光晕     | `rgba(22, 155, 91, .16)`                                 |
| 引用块渐变底   | `linear-gradient(90deg, rgba(主色,.10), rgba(主色,.02))` |
| 胶囊标签底     | `rgba(主色, .10)`                                        |
| 导航圆点（常态）| `rgba(主色, .22)`，激活时 `box-shadow: 0 0 0 4px rgba(主色,.15)` |
| 焦点环         | `box-shadow: 0 0 0 3px rgba(主色, .15)`                  |
| 深色模式面板   | 深色下整体透明度提高（如 `.96`），因为暗底本身吸光      |

> **原则：浅底一律用"主色 + 低透明度"叠出来的，不要直接调浅蓝色实值。** 这样换肤时浅底会自动跟着变，深色模式也能直接复用同一套 `rgba()` 只换底色。

### 2.2 排版令牌

```css
:root {
  --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI",
               "PingFang SC", "Hiragino Sans GB",
               "Microsoft YaHei", "Noto Sans SC", sans-serif;
}
```

| 层级      | 字号                      | 字重 | 行高 | 用途       |
| --------- | ------------------------- | ---- | ---- | ---------- |
| Display   | `clamp(40px, 10vw, 80px)` | 800  | .98  | 主标题     |
| Heading 1 | 17–18px                   | 700  | 1.3  | 区块标题   |
| Heading 2 | 15–16px                   | 700  | 1.4  | 卡片标题   |
| Body      | 13–14px                   | 400  | 1.55 | 正文       |
| Caption   | 11–12px                   | 400  | 1.5  | 辅助说明   |
| Micro     | 10–11px                   | 600  | 1.4  | 标签、徽章 |

> 数字使用 `font-variant-numeric: tabular-nums`，避免跳动。

#### 2.2.1 字体体系与加载策略（可选但强烈建议）

自建字体是这套 UI 的"气质来源"，但中文字体动辄 5–20 MB，直接整包加载等于给首屏判死刑。推荐三层策略：

**① 多字重 + 可变区间声明**：一个字体家族用多条 `@font-face` 覆盖 400 / 500–600 / 700–900，字重区间用 `font-weight: 500 600` 这种**区间语法**（可变字体友好），避免浏览器合成假粗体。

**② 子集化（subset）+ 兜底家族**：扫描站点实际用字，只裁出用到的字形；再准备一份"常用 8000 字"的兜底子集，挂成第二个家族接在 `--font-sans` 末尾。主字体缺字时才会请求兜底字体，日常几乎零成本。

```css
@font-face {
  font-family: "Brand-Round";
  src: url("/fonts/brand-round-subset.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;     /* 关键：先显示系统字，字体到了再换，杜绝白屏 */
}
@font-face {
  font-family: "Brand-Round-Fallback";
  src: url("/fonts/brand-round-8105.woff2") format("woff2");
  font-weight: 400;
  font-display: swap;
}

:root {
  --font-fallback: -apple-system, BlinkMacSystemFont, "Segoe UI",
                   "PingFang SC", "Hiragino Sans GB",
                   "Microsoft YaHei", "Noto Sans SC", sans-serif;
  /* 主字体 → 兜底子集 → 系统字，形成三级回退链 */
  --font-sans: "Brand-Round", "Brand-Round-Fallback", var(--font-fallback);
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
```

**③ 字体偏好预置（防闪烁）**：若允许用户在主字体 / 系统字体间切换，必须在 `<head>` 样式之前用同步脚本读 `localStorage` 并写回变量，否则每次刷新都会"字体闪变"：

```html
<script>
  (function () {
    try {
      if (localStorage.getItem('home-font') === 'system') {
        document.documentElement.style.setProperty('--font-sans', 'var(--font-fallback)');
      }
    } catch (e) {}
  })();
</script>
```

> 子集化后**新增内容务必重跑子集脚本**，否则生僻字会静默回退到系统字体——排版不报错，只是不好看，属于最难发现的那类 bug。

### 2.3 间距令牌（8px 基准）

| 变量        | 值     |
| ----------- | ------ |
| `--space-1` | `4px`  |
| `--space-2` | `8px`  |
| `--space-3` | `12px` |
| `--space-4` | `16px` |
| `--space-5` | `20px` |
| `--space-6` | `24px` |
| `--space-8` | `32px` |

### 2.4 圆角令牌

| 变量            | 值       | 用途                     |
| --------------- | -------- | ------------------------ |
| `--radius-sm`   | `4px`    | 标签、小徽章             |
| `--radius-md`   | `8px`    | 次级按钮、缩略图、面板   |
| `--radius-lg`   | `12px`   | 卡片、主按钮、弹窗内模块 |
| `--radius-xl`   | `16px`   | 弹窗外框、大面板         |
| `--radius-full` | `9999px` | 头像、状态点、Toast      |

### 2.5 阴影令牌

| 变量                  | 推荐值                      | 用途          |
| --------------------- | --------------------------- | ------------- |
| `--shadow-card`       | `0 2px 8px rgba(0,0,0,.06)` | 卡片默认态    |
| `--shadow-card-hover` | `0 4px 16px rgba(0,0,0,.1)` | 卡片悬停态    |
| `--shadow-accent`     | `0 6px 20px rgba(主色,.25)` | 主按钮 / 头像 |

> `--shadow-accent` 在参考实现中常命名为 `--shadow-blue`（`0 6px 20px rgba(18,138,250,.25)`）。**深色模式下必须整体换成黑底投影**（如 `0 2px 8px rgba(0,0,0,.38)`），否则主色发光在暗底上会变成刺眼的光斑——这是深色模式最常见的翻车点。

### 2.6 动效令牌

```css
:root {
  --ease-out:    cubic-bezier(.22, .61, .36, 1);   /* 入场 */
  --ease-in-out: cubic-bezier(.65, .05, .36, 1);   /* 页面切换 */
  --ease-soft:   cubic-bezier(.4, 0, .2, 1);       /* 尺寸过渡 */

  --duration-fast:   120ms;
  --duration-base:   200ms;
  --duration-slow:   380ms;
  --duration-page:   780ms;

  --btn-skew: -10deg;   /* 全局倾斜角，可按项目调整 */
}
```

> 参考实现中常见拼写为 `--page-ease`（= `--ease-in-out`）与 `--page-duration`（= `--duration-page`）。二者等价，只需保留一套。
>
> **`--btn-skew` 是一个"活令牌"**：它会在断点里被覆盖（`≤480px → -6deg`，极窄屏 `-4deg`）。所有用到倾斜的组件（按钮、名牌、增减器数值框、价格框）都必须引用这个变量而不是写死角度，这样"移动端收敛斜角"才能一次生效。

### 2.7 布局令牌

```css
:root {
  --topbar-h:     56px;
  --content-max:  1080px;   /* 主内容最大宽度 */
  --sidebar-w:    282px;    /* 侧栏推荐宽度 */
}
```

### 2.8 深色模式令牌

深色模式**不是**把颜色反过来，而是重新定义一整套令牌。做法：不改组件样式，只在 `:root[data-theme="dark"]` 里覆盖变量值。

```css
:root[data-theme="dark"] {
  color-scheme: dark;            /* 关键：让原生控件 / 滚动条也跟着变暗 */

  /* 主色整体提亮、降饱和，暗底上才够清晰 */
  --color-primary:  #4FB8F0;
  --color-primary-hover:  #7ACDFF;
  --color-primary-active: #35A0D8;
  --color-primary-light:  #6FA8D6;
  --color-primary-alt:    #9A9DE8;
  --color-accent:         #8C9BFF;

  /* 三级暗面：页面底 < 面板 < 次级块，层次靠明度而不是边框 */
  --color-bg-light:   #12161F;   /* 页面底色 */
  --color-bg-white:   #1B2230;   /* 卡片 / 面板 */
  --color-bg-soft:    #232B3A;   /* 次级块 / 输入区 */
  --color-border:        #2B3546;
  --color-border-strong: #3B465C;

  /* 文字不要纯白，否则在暗底上发"毛边" */
  --color-text-primary:   #EAF2FA;
  --color-text-body:      #C6D2E0;
  --color-text-secondary: #93A3B8;
  --color-text-disabled:  #6B7A8E;

  /* 功能色也要提亮，暗底上原色会"糊" */
  --color-danger:  #FF6B75;
  --color-success: #4ED08A;
  --color-warning: #FFD84D;

  /* 投影换黑底，去掉彩色发光 */
  --shadow-card:       0 2px 8px rgba(0, 0, 0, .38);
  --shadow-card-hover: 0 4px 16px rgba(0, 0, 0, .5);
}
```

#### 深色模式适配清单

换一套变量只完成 60%，剩下 40% 是那些**写死了颜色的地方**。逐条排查：

| 问题 | 表现 | 处理 |
| --- | --- | --- |
| 硬编码浅色底 | `background: #fff` 在暗底上变成刺眼白块 | 全部换成 `var(--color-bg-white)` |
| 硬编码深色文字 | `color: #333` 在暗底上直接消失 | 换成 `var(--color-text-primary)` |
| SVG 描边写死 | 图标 `stroke="#333"` 看不见 | 改成 `currentColor`，或深色下单独覆盖 `stroke` |
| 主色发光阴影 | `rgba(主色,.28)` 在暗底变光斑 | 深色下改 `rgba(0,0,0,.3)` |
| 主按钮过亮 | 亮青底 + 白字像手电筒 | 深色下压到深蓝（如 `#2277A5`） |
| 彩色渐变缩略图 | 6 色渐变在暗底太跳 | 上层叠 `linear-gradient(rgba(0,0,0,.4), rgba(0,0,0,.65))` |
| 网格 / 斜纹纹理 | 白色细线在暗底成"雪花" | 纹理透明度降到 `.2` 或改为主色低透明度 |
| 玻璃拟态 | 半透明白底透出暗背景，变灰脏 | 换成半透明**暗色**底（如 `rgba(27,34,48,.55)`），并把不透明度提高 |
| 单色 Logo | 深色 Logo 在暗底消失 | `filter: invert(1) hue-rotate(180deg) brightness(1.2)` 反色后再转回原色相 |
| 头像 / 图片 | 亮图在暗底突兀 | `filter: brightness(.78) saturate(.88)` 压暗 |

> **判断标准**：把页面切到深色，只做"能看清"是不够的——所有发光、所有纯白、所有纯黑文字都该被重新审一遍。刺眼比看不清更常见。

### 2.9 背景氛围层

这套 UI 的"空气感"来自两层几乎看不见的固定背景。它们**不随内容滚动、不接收事件**，纯装饰：

```css
/* 第一层：三团径向光晕，定位在视口百分比位置 */
body::before {
  content: "";
  position: fixed; inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 10%  4%, rgba(18, 138, 250, .12), transparent 42%),
    radial-gradient(circle at 92% -4%, rgba(171, 215, 255, .42), transparent 46%),
    radial-gradient(circle at 72% 96%, rgba(190, 192, 236, .22), transparent 46%);
}

/* 第二层：32px 网格线，制造"科技感"底纹 */
body::after {
  content: "";
  position: fixed; inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(18, 138, 250, .035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(18, 138, 250, .035) 1px, transparent 1px);
  background-size: 32px 32px;
}
```

**三个必须遵守的点**：

1. `z-index: 0` + 内容层 `z-index: 1+`，否则氛围层会盖住内容（或者反过来被内容盖死）
2. `pointer-events: none`，否则它会吃掉所有点击
3. 深色模式下光晕颜色要**换一套**（主色提亮 + 换成蓝紫系），透明度整体抬高一点，否则暗底上根本看不见：

```css
:root[data-theme="dark"] body::before {
  background:
    radial-gradient(circle at 10%  4%, rgba(79, 184, 240, .16), transparent 42%),
    radial-gradient(circle at 92% -4%, rgba(68, 84, 248, .18), transparent 46%),
    radial-gradient(circle at 72% 96%, rgba(140, 155, 255, .12), transparent 46%);
}
```

> 氛围层是"低成本高级感"的典型：两条 `::before/::after` 就能让纯白页面不再像没做完的 PPT。但**别贪心**——透明度超过 0.2 就从"氛围"变成"脏"。`body` 同时要记得 `overflow: hidden`（整页分页场景）或至少 `overscroll-behavior: none`，避免固定层在橡皮筋滚动时露馅。

---

## 三、基础组件

### 3.1 按钮（Button）

**核心特征：全局倾斜。** 所有按钮统一 `skewX(var(--btn-skew))`，形成"斜切卡片"的视觉签名。

```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--radius-lg);
  font-weight: 700;
  letter-spacing: .3px;
  white-space: nowrap;
  transform: skewX(var(--btn-skew));
  transform-origin: center;
  transition: background var(--duration-fast) ease,
              transform var(--duration-fast) ease,
              box-shadow var(--duration-base) ease,
              border-color var(--duration-fast) ease;
}
.btn:hover  { transform: skewX(var(--btn-skew)) translateY(-2px); }
.btn:active { transform: skewX(var(--btn-skew)) scale(.96); }
```

#### 尺寸规格

| 尺寸 | 高度 | 内边距   | 字号 | 字重 |
| ---- | ---- | -------- | ---- | ---- |
| 主   | 52px | `0 26px` | 16px | 700  |
| 次   | 44px | `0 22px` | 14px | 600  |
| 小   | 36px | `0 16px` | 13px | 600  |

#### 变体

| 变体      | 底色              | 文字色            | 描边                                |
| --------- | ----------------- | ----------------- | ----------------------------------- |
| Primary   | `--color-primary` | `#fff`            | 无                                  |
| Secondary | `#fff`            | `--color-primary` | `1.5px solid --color-primary-light` |
| Ghost     | `rgba(主色,.08)`  | `--color-primary` | 无                                  |
| Danger    | `--color-danger`  | `#fff`            | 无                                  |

#### 关键实现约束

1. **状态叠加必须在同一 `transform` 中**，否则倾斜会失效：
   - ✅ `transform: skewX(var(--btn-skew)) translateY(-2px);`
   - ❌ `transform: translateY(-2px);`
2. **触摸设备上锁定 hover 副作用**，避免样式残留：
   ```css
   @media (hover: none) {
     .btn:hover { transform: skewX(var(--btn-skew)); }
   }
   ```
3. **移动端可收敛倾斜角**：`@media (max-width: 480px) { --btn-skew: -6deg; }`

### 3.2 卡片（Card）

```css
.card {
  position: relative;
  background: var(--color-bg-white);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-card);
  padding: var(--space-4);
  transition: box-shadow var(--duration-base) ease,
              transform var(--duration-fast) ease;
}
.card:hover  { box-shadow: var(--shadow-card-hover); }
.card:active { transform: scale(.98); }

/* 静态卡片：不可点击，禁用缩放反馈 */
.card--static:active { transform: none; }
```

#### 卡片变体

| 变体       | 用途     | 特征                                |
| ---------- | -------- | ----------------------------------- |
| 缩略图卡片 | 内容列表 | 左缩略图 + 右正文，窄屏时缩略图收窄 |
| 面板       | 信息展示 | 标题栏 + 键值行列表，行间 1px 分隔  |
| 骨架卡     | 加载占位 | 灰底 + 三条渐变动画条               |
| 数据卡     | 数值统计 | 大数字 + 单位，`tabular-nums`       |
| 高亮卡     | 主视觉   | 大标题 + 强调色渐变背景             |

### 3.3 标签 / 徽章（Tag / Chip）

两种高度层级，覆盖不同场景：

| 类型 | 高度 | 圆角          | 字号 | 内边距  | 场景       |
| ---- | ---- | ------------- | ---- | ------- | ---------- |
| Chip | 20px | `--radius-sm` | 11px | `0 7px` | 内容标签   |
| Tag  | 24px | `--radius-sm` | 12px | `0 8px` | 状态、分类 |

**默认 Chip 配色**：底 `rgba(主色,.09)`，字 `--color-primary`。

**功能 Tag 配色**：

| 类型   | 底                | 字                     |
| ------ | ----------------- | ---------------------- |
| 主色系 | `--color-primary` | `#fff`                 |
| 危险系 | `--color-danger`  | `#fff`                 |
| 警告系 | `--color-warning` | `--color-text-primary` |
| 成功系 | `--color-success` | `#fff`                 |

### 3.4 进度条（Progress Bar）

```css
.progress-bar {
  height: 8px;
  border-radius: var(--radius-sm);
  background: #F0F0F0;
  overflow: hidden;
}
.progress-bar__fill {
  height: 100%;
  border-radius: var(--radius-sm);
  background: linear-gradient(90deg, var(--color-primary), #4FA9FF);
  transition: width .3s var(--ease-soft);
}
```

### 3.5 图标按钮（Icon Button）

```css
.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--color-text-secondary);
  transition: background var(--duration-fast) ease,
              transform var(--duration-fast) ease,
              color var(--duration-fast) ease;
}
.icon-btn:hover  { background: rgba(主色,.08); color: var(--color-primary); }
.icon-btn:active { transform: scale(.94); }
```

**强调变体**（如返回按钮）：实色底 + 白图标，尺寸 42 × 42px。

### 3.6 输入框（Input）

```css
.input {
  height: 44px;
  padding: 0 16px;
  border-radius: var(--radius-md);
  border: 1.5px solid var(--color-border);
  background: #fff;
  font-size: 14px;
  transition: border-color var(--duration-fast) ease,
              box-shadow var(--duration-fast) ease;
}
.input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(主色,.15);
}
```

### 3.7 状态指示点（Status Dot）

一个 7–9px 的小圆点，配光晕表达状态。**在线态加呼吸脉冲**，其余静默——脉冲本身就是"活着"的信号。

```css
.dot {
  width: 9px; height: 9px;
  border-radius: 50%;
  flex: 0 0 auto;
  background: var(--color-text-disabled);   /* 默认 = 离线 */
}
.dot.online  { background: var(--color-success); animation: pulse 2s ease-in-out infinite; }
.dot.away    { background: #F0B429; }       /* 离开：琥珀 */
.dot.busy    { background: var(--color-danger); }
.dot.offline { background: var(--color-text-disabled); }

@keyframes pulse {
  0%   { box-shadow: 0 0 0 0 rgba(22, 155, 91, .45); }
  70%  { box-shadow: 0 0 0 8px rgba(22, 155, 91, 0); }
  100% { box-shadow: 0 0 0 0 rgba(22, 155, 91, 0); }
}
```

配套的**文字配色**要跟点同色，否则点绿字灰，用户会以为坏了：

| 状态 | 点色 | 文字色 |
| --- | --- | --- |
| 在线 | `--color-success` | `--color-success` |
| 离开 | `#F0B429` | `#B07A00`（暗一档，保证 4.5:1） |
| 忙碌 | `--color-danger` | `--color-danger` |
| 离线 | `--color-text-disabled` | `--color-text-secondary` |

> 光晕用 `box-shadow` 扩散而**不要**用 `transform: scale()`——后者会推动周围文字重排，在列表里会看到整行抖动。

### 3.8 数值增减器（Stepper）

"数量 + 减 / 加"的组合控件，用于购买、配额、计数器。**倾斜语言在这里同样适用**：中间数值框和两侧按钮都 `skewX`，形成招牌的斜切块。

```css
.modal-stepper {
  display: flex; align-items: center; justify-content: center;
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  background: var(--color-bg-soft);
}
.step-btn {
  padding: 8px 12px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-bg-white);
  font-size: 13px; font-weight: 700;
  color: var(--color-text-secondary);
  white-space: nowrap;
  transform: skewX(var(--btn-skew));
  transition: background .15s ease, transform .15s ease;
}
.step-btn:active { transform: skewX(var(--btn-skew)) scale(.95); }

/* 中间数值：深底白字 + 倾斜，视觉重量最高 */
.step-display {
  flex: 1 1 auto; min-width: 140px;
  display: flex; align-items: center; justify-content: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: var(--radius-md);
  background: #3B4D63;          /* 深蓝灰，不与主色抢戏 */
  color: #fff;
  font-size: 20px; font-weight: 800;
  font-variant-numeric: tabular-nums;
  transform: skewX(var(--btn-skew));
}
```

要点：

- 数值用 `tabular-nums`，数字变化时宽度不跳
- `+ / -` 按钮若用图标，字号放大到 18px、内边距压窄（`6px 14px`），倾斜后仍要保证热区 ≥ 44px
- 减到下限时置 `disabled` 并降透明度，不要让它变成可点击的"未响应"

### 3.9 等宽信息块（Mono Block）

用于展示指纹、密钥、ID、哈希等**必须逐字符核对**的内容。特征：等宽字体、分组留空、可整体选中、浅底虚线框。

```css
.mono-block {
  font-family: var(--font-mono);
  font-size: 12.5px;
  letter-spacing: .04em;
  line-height: 1.7;
  color: var(--color-text-primary);
  word-break: break-all;         /* 长串必须能断行，否则撑破卡片 */
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: linear-gradient(90deg, rgba(主色, .08), rgba(主色, .02));
  border: 1px dashed rgba(主色, .28);
  user-select: all;              /* 一次点击全选，省得用户手动拖 */
}
```

> 每 4 位插一个空格（`ABCD EFGH IJKL`）能显著降低人工核对时的串行错误。配合 `.mono-block + 复制按钮`（`navigator.clipboard` + `execCommand` 兜底）是标准组合。

---

## 四、复合组件

### 4.1 顶栏（Topbar）

固定顶栏，毛玻璃背景，高度 `56px`。

```css
.topbar {
  position: fixed; top: 0; left: 0; right: 0;
  z-index: 200;
  height: var(--topbar-h);
  display: flex; align-items: center; gap: 12px;
  padding: 0 20px;
  background: rgba(255, 255, 255, .92);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(0, 0, 0, .05);
}
```

**结构建议**：`[返回按钮] [品牌 / 标题] [弹性空白] [资源 / 操作] [菜单]`

**响应式**：窄屏（≤ 640px）时隐藏次要资源项，内边距收紧至 12px。

### 4.2 导航（Navigation）

#### 圆点导航（分页场景）

```css
.pager-nav {
  position: fixed; right: 20px; top: 50%;
  transform: translateY(-50%);
  display: flex; flex-direction: column; gap: 14px;
  z-index: 120;
}
.pager-nav__dot {
  width: 10px; height: 10px;
  border-radius: 50%;
  background: rgba(主色, .22);
  transition: background .25s, transform .25s, box-shadow .25s;
}
.pager-nav__dot.is-active {
  background: var(--color-primary);
  transform: scale(1.35);
  box-shadow: 0 0 0 4px rgba(主色, .15);
}
/* 扩大点击热区 */
.pager-nav__dot::before { content: ""; position: absolute; inset: -9px; }
```

#### 下拉菜单

```css
.dropdown {
  position: absolute;
  top: calc(100% + 15px);
  right: 0;
  min-width: 180px;
  padding: 6px;
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, .96);
  -webkit-backdrop-filter: blur(14px);
  opacity: 0; visibility: hidden;
  transform: translateY(-8px);
  transition: opacity .22s var(--ease-out),
              transform .22s var(--ease-out),
              visibility .22s;
}
.dropdown.is-open { opacity: 1; visibility: visible; transform: translateY(0); }
```

**菜单项悬停**：`padding-left` 由 12px 增至 16px，形成横向"推出"效果。

### 4.3 卡片列表（List）

```css
.list {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3);
}

/* 左图右文变体 */
.list-item--media {
  padding: 0;
  overflow: hidden;
  display: grid;
  grid-template-columns: 184px minmax(0, 1fr);
}
@media (max-width: 640px) {
  .list-item--media { grid-template-columns: 104px minmax(0, 1fr); }
}
```

**缩略图渐变**：从 6–8 色调色板中循环取用，通过 CSS 变量注入：

```css
.list-item__thumb {
  background: linear-gradient(135deg, var(--c1), var(--c2));
}
/* 叠加网格纹理，增加"科技感" */
.list-item__thumb::after {
  background-image:
    linear-gradient(rgba(255,255,255,.14) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.14) 1px, transparent 1px);
  background-size: 20px 20px;
  opacity: .5;
}
```

### 4.4 分页器（Pager）

```css
.pager__btn {
  min-width: 38px; height: 38px;
  padding: 0 13px;
  border-radius: var(--radius-md);
  font-size: 13px; font-weight: 700;
  background: #fff;
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-card);
  transition: background .18s, color .18s, border-color .18s,
              transform .12s, box-shadow .2s;
}
.pager__btn:hover:not(:disabled):not(.is-current) {
  color: var(--color-primary);
  border-color: var(--color-primary-light);
  background: rgba(主色, .06);
}
.pager__btn.is-current {
  color: #fff;
  background: var(--color-primary);
  border-color: var(--color-primary);
  box-shadow: 0 4px 14px rgba(主色, .28);
}
.pager__btn:disabled { opacity: .4; cursor: not-allowed; }
```

**页码窗口算法**：设定可视窗口 `PAGER_WINDOW = 7`，中间页用 `…` 占位。

### 4.5 弹窗（Modal）

```css
.modal-overlay {
  position: fixed; inset: 0;
  z-index: 1000;
  display: flex; align-items: center; justify-content: center;
  padding: 12px;
  background: rgba(0, 0, 0, .4);
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
}
.modal-box {
  width: 100%; max-width: 480px;
  border-radius: var(--radius-xl);
  box-shadow: 0 10px 40px rgba(0, 0, 0, .15);
  max-height: calc(100dvh - 24px);
  display: flex; flex-direction: column;
  animation: modalIn .3s var(--ease-out);
}
@keyframes modalIn {
  from { opacity: 0; transform: scale(.95) translateY(10px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}
```

**结构三段式**：`header`（固定）/ `body`（可滚动）/ `footer`（固定）。

**移动端**（≤ 480px）：
- 价格 / 信息区由横向改纵向，避免重叠
- footer 加 `padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px))`

### 4.6 轻提示（Toast）

```css
.toast {
  position: fixed;
  left: 50%;
  top: calc(var(--topbar-h) + 16px);
  z-index: 99999;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  max-width: min(86vw, 360px);
  padding: 10px 20px;
  border-radius: var(--radius-full);
  background: rgba(255, 255, 255, .92);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: var(--shadow-card-hover);
  font-size: 14px;
  font-weight: 600;
  white-space: pre-line;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, -10px);
  transition: opacity .25s var(--ease-out),
              transform .25s var(--ease-out);
}
.toast.is-visible { opacity: 1; transform: translate(-50%, 0); }

/* 左侧主色小圆点 */
.toast::before {
  content: "";
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(主色, .15);
}
```

**默认时长**：显示 1800ms，退场 300ms。

### 4.7 悬停提示（Tooltip）

用于给文中术语加轻量注解。**实现关键：把 tooltip 传送到 `<body>` 下**，用 `position: fixed` 定位，彻底避开祖先 `overflow: hidden` 的裁剪。

```html
<span class="hint">可见文字
  <span class="hint__tip">
    <span class="hint__title">标题（可选）</span>
    提示内容，可用 &lt;br&gt; 换行
  </span>
</span>
```

```css
.hint {
  position: relative;
  cursor: help;
  border-bottom: 1px dashed currentColor;
  white-space: nowrap;
}
.hint:hover { border-bottom-style: solid; }

.hint__tip {
  position: fixed;
  min-width: 200px;
  max-width: 300px;
  width: max-content;
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  background: #fff;
  box-shadow: 0 8px 28px rgba(0,0,0,.12), 0 2px 8px rgba(0,0,0,.06);
  border: 1px solid var(--color-border);
  font-size: 13px;
  line-height: 1.65;
  white-space: normal;
  word-break: break-word;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transform: translateY(6px);
  transition: opacity .25s var(--ease-out),
              transform .25s var(--ease-out),
              visibility .25s;
  z-index: 999999;
}
.hint__tip.is-visible { opacity: 1; visibility: visible; transform: translateY(0); }
.hint__tip.is-below   { transform: translateY(-6px); }
.hint__tip.is-below.is-visible { transform: translateY(0); }
```

**定位逻辑**：
1. 水平以触发元素中心对齐，夹在视口左右安全区（距边 ≥ 8px）内
2. 垂直默认在元素上方；空间不足时翻到下方，加 `.is-below` 类，箭头方向同步翻转
3. 每次显示前重新计算，滚动 / 缩放 / 触摸时隐藏

**事件驱动**：`mouseover` / `mouseout` / `focusin` / `focusout` 事件委托，支持动态插入内容。

### 4.8 悬浮面板（Float Panel）

用于音乐播放器、辅助工具等。

```css
.float-panel {
  position: fixed;
  top: calc(var(--topbar-h) + 20px);
  right: 20px;
  z-index: 9999;
  width: 330px;
  max-width: calc(100vw - 24px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  transform: translateX(calc(100% + 24px));
  transition: opacity .28s var(--ease-out),
              transform .38s var(--ease-out),
              visibility .38s ease;
}
.float-panel.is-visible {
  opacity: 1; visibility: visible;
  transform: translateX(0);
}
```

**关闭行为**：点击面板外部 / 按 `Esc` / 滚动页面 均关闭。

### 4.9 资源栏（Resource Bar）

游戏化顶栏的灵魂：一排"图标 + 数值"的货币 / 体力展示，中间用分隔符切开，末尾挂一个"补充"按钮。

```css
.resources {
  display: flex; align-items: center;
  gap: 18px;
  margin-right: 4px;
}
.resource {
  display: flex; align-items: center; gap: 8px;
  font-size: 15px; font-weight: 600;
  color: var(--color-text-primary);
  font-variant-numeric: tabular-nums;   /* 数值变化不抖 */
}
.resource__icon { width: 22px; height: 22px; object-fit: contain; }

/* 分隔符：一段浅灰竖线，纯装饰 */
.resource-sep {
  color: var(--color-text-disabled);
  font-size: 14px;
  user-select: none; pointer-events: none;
}

/* "+" 按钮：圆形弱化，只在 hover 出浅底 */
.resource-add {
  width: 32px; height: 32px;
  display: grid; place-items: center;
  border-radius: 50%;
  color: var(--color-primary);
  transition: background .2s, color .2s;
}
.resource-add:hover { background: rgba(主色, .1); }
```

**响应式**：资源栏是顶栏里**第一个该被收起**的东西。用 `max-width` 过渡把它"挤"出去，而不是 `display: none` 硬切：

```css
.resources {
  min-width: 0;            /* 否则 max-width:0 会被 min-width:auto 顶住 */
  overflow: hidden;
  max-width: 520px;        /* 足够容纳完整资源栏 */
  white-space: nowrap;
  transition: max-width .42s var(--ease-in-out),
              opacity .26s ease, margin .42s var(--ease-in-out);
}
.topbar.is-compact .resources {
  max-width: 0; opacity: 0; margin: 0; padding: 0;
  pointer-events: none;
}
```

> `min-width: 0` 是这段代码的**唯一难点**。flex 子项默认 `min-width: auto`，不给 0 的话 `max-width: 0` 完全无效——你会盯着一个不动的东西怀疑人生。

### 4.10 主题切换按钮

单个图标按钮承载两种状态，靠 CSS 显隐切换图标，靠 JS 维护 `aria-pressed`：

```css
.icon-btn__moon { display: none; }
:root[data-theme="dark"] .icon-btn__sun  { display: none; }
:root[data-theme="dark"] .icon-btn__moon { display: block; }
```

```js
function sync() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  btn.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
  btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  meta.setAttribute('content', dark ? '#12161F' : '#21a5e3');  // 同步移动端浏览器主题色
}
```

> **展示"目标状态"还是"当前状态"？** 这里的选择是：图标显示"点下去会变成什么"（当前浅色 → 显示月亮 = 点了变暗）。两种约定都可以，但全站必须一致，且必须用 `aria-label` 说清楚，否则读屏用户永远猜不到。

### 4.11 空 / 加载 / 错误状态

列表的三种非正常态，统一用**虚线框 + 居中文本**，与内容卡片区分开：

```css
.state-block {
  grid-column: 1 / -1;              /* 在 grid 列表里横跨整行 */
  padding: 34px 22px;
  text-align: center;
  background: var(--color-bg-white);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  font-size: 13px;
  line-height: 1.85;
  color: var(--color-text-secondary);
}
.state-block > b {
  display: block;
  margin-bottom: 6px;
  font-size: 15px;
  color: var(--color-text-primary);
}
/* 状态块里的行内代码 / 路径 */
.state-block code {
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--color-primary);
  background: rgba(主色, .08);
  overflow-wrap: anywhere;
}
```

加载态优先用**骨架屏**（见 9.5）而不是转圈——骨架屏能提前暗示布局，视觉上也不"卡"。只有操作类等待（提交、上传）才用 spinner。

### 4.12 代码块（Code Block）

深色底 + 顶部工具条（三个红黄绿圆点 + 语言标签 + 复制按钮），是技术博客的标配。用它时**不要再套浅色卡片**，让它自己在页面里"沉"下去。

```css
.code-block {
  position: relative;
  margin: 22px 0;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: #22344C;                              /* 深蓝灰，比纯黑柔和 */
  box-shadow: 0 8px 24px rgba(20, 40, 60, .18);
  border: 1px solid rgba(255, 255, 255, .07);
}
.code-block__bar {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 14px;
  background: rgba(255, 255, 255, .05);
  border-bottom: 1px solid rgba(255, 255, 255, .07);
}
.code-block__dots { display: flex; gap: 5px; }
.code-block__dots i {
  width: 9px; height: 9px; border-radius: 50%;
  background: rgba(255, 255, 255, .16);
}
.code-block__dots i:nth-child(1) { background: #F4756A; }
.code-block__dots i:nth-child(2) { background: #FFD84D; }
.code-block__dots i:nth-child(3) { background: #4ED08A; }

.code-block__lang {
  font-family: var(--font-mono);
  font-size: 11px; font-weight: 700;
  letter-spacing: .12em;
  text-transform: uppercase;       /* 语言标签统一大写，视觉整齐 */
  color: #7A92AA;
}
.code-block__copy {
  margin-left: auto;               /* 靠右 */
  padding: 4px 10px;
  border-radius: var(--radius-full);
  font-size: 11.5px; font-weight: 700;
  color: #A9CBE8;
  background: rgba(255, 255, 255, .07);
  transition: background .18s ease, color .18s ease, transform .12s ease;
}
.code-block__copy.is-done { color: #7EE7B0; background: rgba(78, 208, 138, .18); }

.code-block pre {
  margin: 0;
  padding: 16px 18px 18px;
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: 12.8px;
  line-height: 1.5;
  color: #DCE9F5;
}
```

**长代码折叠**：超过约 18 行（约 `380px`）时折叠，底部加渐变遮罩 + "展开"按钮；展开后遮罩淡出、箭头旋转 180°。

```css
.code-block.has-overflow pre {
  max-height: 380px;
  overflow-y: hidden;
  transition: max-height .6s var(--ease-out);
}
.code-block.has-overflow::after {       /* 底部渐隐，暗示"下面还有" */
  content: "";
  position: absolute; left: 0; right: 0; bottom: 0;
  height: 96px;
  pointer-events: none;
  background: linear-gradient(to bottom, transparent 0%, rgba(34,52,76,.85) 55%, #22344C 100%);
  transition: opacity .4s ease;
}
.code-block.has-overflow.is-expanded::after { opacity: 0; visibility: hidden; }
```

> 语法高亮色（Pygments 之类）必须**按深色底调校**，不能直接搬浅色主题的色值——浅色主题里的深蓝注释放到 `#22344C` 上等于隐形。约定俗成：注释偏灰蓝斜体、关键字偏紫、字符串偏绿、数字偏橙。

### 4.13 滚动条美化

内容区（非整页分页的页面）建议美化滚动条，用令牌管理，深色下换色：

```css
:root {
  --scrollbar-size: 10px;
  --scrollbar-track: transparent;
  --scrollbar-thumb: rgba(主色, .32);
  --scrollbar-thumb-hover: rgba(主色, .55);
  --scrollbar-thumb-active: rgba(主色, .75);
}
html {                                   /* Firefox */
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}
::-webkit-scrollbar { width: var(--scrollbar-size); height: var(--scrollbar-size); }
::-webkit-scrollbar-thumb {
  background-color: var(--scrollbar-thumb);
  border-radius: 999px;
  border: 2px solid transparent;         /* 用边框做内缩，比 padding 稳 */
  background-clip: padding-box;
}
```

> 整页分页的 `.page` 容器要**隐藏**滚动条（`scrollbar-width: none` + `::-webkit-scrollbar { display: none }`），因为它靠翻页而不是滚动条导航；但内嵌的代码块、播放列表、横向滚动条要保留。

### 4.14 自定义光标

三种 `.cur` 文件覆盖三种语义，形成"整个网站都被重新设计过"的细节感：

```css
html, body              { cursor: url('/src/cursors/normal.cur'), auto; }
a, button, .btn, [role="button"],
.clickable              { cursor: url('/src/cursors/link.cur'), pointer; }
.hover-hint             { cursor: url('/src/cursors/help.cur'), help; }

/* 必须有：输入区回退系统文本光标，否则打字时看不到 I 型光标 */
input, textarea, [contenteditable="true"] { cursor: auto; }
```

| 光标 | 文件 | 使用场景 |
| --- | --- | --- |
| 普通 | `normal.cur` | 全局默认 |
| 链接 | `link.cur` | 所有可点击元素（含 `role="button"`） |
| 帮助 | `help.cur` | 带 tooltip 的术语 |

> 触屏设备上自定义光标完全无效，所以**不要**在 `@media (hover: none)` 里保留 hover 副作用，光标与 hover 要一起降级。

### 4.15 回到顶部（Back to Top）

固定右下角的圆形主色按钮，滚动超过一屏才出现：

```css
.to-top {
  position: fixed; right: 22px; bottom: 26px;
  z-index: 150;
  width: 44px; height: 44px;
  border-radius: 50%;
  display: grid; place-items: center;
  color: #fff;
  background: var(--color-primary);
  box-shadow: 0 6px 20px rgba(主色, .35);
  opacity: 0; visibility: hidden;
  transform: translateY(12px);
  transition: opacity .25s ease, transform .3s var(--ease-out),
              visibility .3s ease, background .18s ease;
}
.to-top.is-visible { opacity: 1; visibility: visible; transform: translateY(0); }
.to-top:active { transform: translateY(0) scale(.92); }
```

> `visibility` 也要进过渡，并在隐藏时延迟 `0.3s` 生效，否则淡出动画会被瞬间切断。若页面底部有固定元素（播放器、悬浮条），`bottom` 要相应上移，别叠在一起。

### 4.16 对话气泡（Speech Bubble）

角色互动式产品的必备件：一个从锚点向上弹出的气泡，带小三角指向"说话的人"。

```css
.char-bubble {
  position: fixed;              /* 由 JS 按锚点坐标定位 */
  z-index: 99998;
  max-width: min(78vw, 360px);
  min-width: 160px;
  padding: 12px 18px;
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, .96);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border: 1px solid var(--color-border);
  box-shadow: 0 8px 28px rgba(0, 0, 0, .12), 0 2px 8px rgba(0, 0, 0, .06);
  white-space: pre-line;        /* 允许 \n 换行 */
  pointer-events: none;         /* 纯展示，不挡点击 */
  opacity: 0;
  transform: translate(-50%, calc(-100% - 14px)) scale(.96);
  transform-origin: 50% 100%;   /* 从底部小三角处"长出来" */
  transition: opacity .25s var(--ease-out), transform .25s var(--ease-out);
}
.char-bubble.is-visible { opacity: 1; transform: translate(-50%, calc(-100% - 14px)) scale(1); }

/* 指向锚点的小三角 */
.char-bubble::after {
  content: "";
  position: absolute; bottom: 100%; left: 50%;
  transform: translateX(-50%);
  border: 8px solid transparent;
  border-bottom-color: rgba(255, 255, 255, .96);
  margin-bottom: -1px;
}
```

`transform-origin: 50% 100%` + `scale` 的配合是关键：气泡从"贴着角色嘴部"的位置弹出，而不是从中心放大。

### 4.17 立绘 + 名牌（Character Card）

游戏角色卡的通用结构：**背景渐变块 + 斜纹 / 柔光装饰 + 立绘图 + 底部倾斜名牌**。

```css
.char-view {
  position: relative;
  display: flex;
  align-items: flex-end;
  min-height: 470px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: linear-gradient(158deg, #7FC4EA 0%, #A9DCF5 42%, #E8F5FD 100%);
  border: 1px solid rgba(255, 255, 255, .6);
  box-shadow: var(--shadow-card);
}
/* 斜纹装饰 */
.char-view::before {
  content: "";
  position: absolute; inset: -20% -10%;
  background: repeating-linear-gradient(118deg,
    rgba(255, 255, 255, .38) 0 2px, transparent 2px 16px);
  opacity: .55;
  pointer-events: none;
}
/* 中央柔光 */
.char-view::after {
  content: "";
  position: absolute;
  width: 78%; aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.92) 0%, rgba(255,255,255,0) 70%);
  pointer-events: none;
}
/* 立绘：顶部对齐裁上半身，放大后微移 */
.char-view__art {
  position: absolute; inset: 0; z-index: 2;
  width: 100%;
  object-fit: cover;
  object-position: 50% 0;
  transform-origin: top center;
  transform: scale(.7) translateX(8%) translateY(-15px);
  pointer-events: none; user-select: none;
  -webkit-user-drag: none;
}
/* 名牌：半透明深底 + 倾斜，压在立绘下沿 */
.char-view__namecard {
  position: relative; z-index: 3;
  width: calc(100% - 24px);
  margin: 0 12px 12px;
  padding: 10px 14px;
  display: flex; align-items: center; gap: 14px;
  border-radius: var(--radius-md);
  background: rgba(21, 40, 68, .82);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: #fff;
  transform: skewX(var(--btn-skew));
  transition: transform .18s ease;
}
.char-view__namecard:hover { transform: skewX(var(--btn-skew)) translateY(-2px); }
```

> 立绘用 `object-fit: cover` + `object-position: 50% 0` 保证**永远从头顶开始裁**——用 `contain` 会留白，用居中裁会切掉脸，这是最稳的一套组合。名牌内部再分"等级竖块（带右边框）+ 名字 + 编号"三段。

### 4.18 页脚（玻璃条 + 运行时长）

页脚用**半透明玻璃条**收尾，比纯色块轻盈得多：

```css
.footer {
  position: relative;
  margin-top: 28px;
  padding: 18px 22px;
  border: 1px solid rgba(255, 255, 255, .65);
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, .55);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  backdrop-filter: blur(16px) saturate(180%);
  box-shadow:
    0 6px 24px rgba(主色, .08),
    inset 0 1px 0 rgba(255, 255, 255, .7);   /* 顶部内高光，模拟玻璃厚度 */
  display: flex; justify-content: space-between;
  align-items: center; flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

/* 老浏览器无 backdrop-filter：退化为接近不透明 */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .footer { background: rgba(255, 255, 255, .92); }
}
```

**实时运行时长**（"立项至今 xx 天 xx 时"）用等比数字 + 主色加粗，外加呼吸绿点：

```css
.uptime { font-variant-numeric: tabular-nums; }
.uptime b { font-size: 13px; font-weight: 800; color: var(--color-primary); }
.uptime-label::before {
  content: "";
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--color-success);
  box-shadow: 0 0 0 3px rgba(22, 155, 91, .16);
  animation: uptime-pulse 2s ease-in-out infinite;
}
```

> 秒级更新的数字**必须** `tabular-nums`，否则每一秒整行都会横向抖一下。`@supports not (backdrop-filter)` 的降级也别省——玻璃条在不支持的浏览器里会变成"半透明色块压在文字上"，比不透明还糟。

---

## 五、布局模式

### 5.1 整页分页（Full-Page Pager）

**适用场景**：单页应用式主页、作品集、多章节内容。

```
┌─────────────────────────────────────┐
│ 顶栏（fixed）                        │
├─────────────────────────────────────┤
│                                     │
│   页面 1   ← 满屏，独立滚动           │
│                                     │
├─────────────────────────────────────┤
│   页面 2                             │
├─────────────────────────────────────┤
│   页面 3                             │
└─────────────────────────────────────┘
        ↑ 右侧圆点导航
```

**核心实现**：

```css
.pager__track {
  height: 100%;
  transition: transform var(--duration-page) var(--ease-in-out);
}
.page {
  height: 100%;
  display: flex;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: calc(var(--topbar-h) + 16px) 20px 24px;
  scrollbar-width: none;
}
.page__inner {
  width: 100%; max-width: var(--content-max);
  margin: auto;   /* 垂直+水平居中，超高时自动退化为可滚动 */
}
```

**切换触发**：

| 输入方式 | 行为                                    |
| -------- | --------------------------------------- |
| 滚轮     | 页内滚到边界后再翻页，带 900ms 冷却     |
| 触摸滑动 | 位移 ≥ 60px 且纵向分量大于横向才触发    |
| 键盘     | `↑/↓`、`PageUp/PageDown`、`Home`、`End` |
| 圆点导航 | 点击直接跳转                            |

**锁定机制**：
- 动画期间 `locked = true`（约 620ms）
- 滚轮额外加 900ms 冷却
- 详情视图（手机端推入式）激活时禁用整页翻页

### 5.2 侧栏 + 主内容（Sidebar + Main）

```css
.layout {
  display: grid;
  grid-template-columns: minmax(0, var(--sidebar-w)) minmax(0, 1fr);
  gap: 22px;
}
@media (min-width: 861px) {
  .layout__sidebar {
    position: sticky;
    top: calc(var(--topbar-h) + 12px);
  }
}
@media (max-width: 860px) {
  .layout { grid-template-columns: 1fr; }
  .layout__main    { order: 1; }
  .layout__sidebar { order: 2; position: static; }
}
```

### 5.3 Master-Detail（主从视图）

**适用场景**：列表 + 详情，例如文档大纲、参数分类、消息列表。

| 断点                | 布局                                                         |
| ------------------- | ------------------------------------------------------------ |
| 桌面（> 900px）     | 两栏：左详情（1.16fr）+ 右列表（.84fr）                      |
| 平板（641–900px）   | 两栏等宽压缩版                                               |
| 中屏（481–640px）   | 单列，列表变底部横向滚动条（`scroll-snap-type: x proximity`） |
| 手机竖屏（≤ 480px） | 推入式：`data-view="list"` / `"detail"` 双屏切换             |

**手机端状态机**：

```css
@media (max-width: 480px) and (orientation: portrait) {
  .master-detail__detail { display: none; }
  .master-detail[data-view="detail"] .master-detail__list { display: none; }
  .master-detail[data-view="detail"] .master-detail__detail {
    display: block;
    animation: slideIn .3s var(--ease-out) backwards;
  }
}
@keyframes slideIn {
  from { opacity: 0; transform: translateX(28px); }
  to   { opacity: 1; transform: translateX(0); }
}
```

**详情卡的非对称切角**（本设计系统标志性装饰）：

```css
.detail-card__frame {
  border-radius: 10px 10px 24px 10px;
  background: linear-gradient(135deg, rgba(255,255,255,.94), rgba(214,238,255,.88));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.9), 0 8px 22px rgba(主色,.14);
}
```

### 5.4 自适应网格（Auto Grid）

卡片列表优先用 `auto-fill + minmax` 一步到位，**别写一堆断点**：

```css
.grid-cards {
  display: grid;
  /* min() 保证极窄屏不会溢出，这是关键 */
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 302px), 1fr));
  gap: 14px;
}
```

- 容器够宽 → 自动变多列；不够宽 → 自动退成单列
- `min(100%, 302px)` 防止在 <302px 的屏幕上 `302px` 撑破容器产生横向滚动
- 卡片本身用 `display: flex; align-items: center` 做"左头像 / 左图标 + 右文字"结构

### 5.5 长文正文排版

文章正文的标题语言要和全站一致，否则读者会有"点进了另一个网站"的割裂感。三种标题各有一套配饰：

```css
/* H1 · 总标题条：深蓝渐变 + 右下斜切（招牌非对称圆角） */
.article h1 {
  margin: 0 0 16px;
  padding: 11px 16px;
  font-size: clamp(15px, 2.4vw, 17px);
  font-weight: 800;
  letter-spacing: .1em;
  text-align: center;
  color: #fff;
  background: linear-gradient(180deg, #33507A 0%, #22344C 100%);
  border-radius: 10px 10px 24px 10px;
  box-shadow: 0 6px 18px rgba(20, 40, 60, .2);
}

/* H2 · 板块标题：左侧渐变竖条 + 右侧渐隐延长线 */
.article h2 {
  display: flex; align-items: center; gap: 10px;
  margin: 18px 0 8px;
  font-size: 15px; font-weight: 800;
  color: var(--color-text-primary);
}
.article h2::before {
  content: ""; flex: 0 0 auto;
  width: 4px; height: 15px; border-radius: 2px;
  background: linear-gradient(180deg, var(--color-primary), var(--color-primary-light));
}
.article h2::after {
  content: ""; flex: 1 1 auto;
  height: 1px;
  background: linear-gradient(90deg, rgba(主色, .3), rgba(主色, 0));
}

/* H3 · 小标题：菱形记号 + 主色文字 */
.article h3 {
  display: flex; align-items: center; gap: 8px;
  font-size: 13.5px; font-weight: 700;
  color: var(--color-primary);
}
.article h3::before {
  content: ""; flex: 0 0 auto;
  width: 5px; height: 5px; border-radius: 1px;
  background: var(--color-primary);
  transform: rotate(45deg);              /* 正方形转 45° = 菱形 */
}

/* 列表项同样用菱形，比原生圆点更有"设计过"的感觉 */
.article li::before {
  content: "";
  position: absolute; left: 2px; top: .75em;
  width: 5px; height: 5px; border-radius: 1px;
  background: var(--color-primary-light);
  transform: rotate(45deg);
}

/* 关键词：主色 + 极浅底，形成内联 chip 感 */
.article strong {
  padding: 0 4px;
  border-radius: 3px;
  font-weight: 700;
  color: var(--color-primary);
  background: rgba(主色, .08);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;           /* 换行时两侧圆角都保留 */
}
```

> `box-decoration-break: clone` 是一个绝大多数人不知道但极有用的属性：不加它，一个跨行的 `strong` 只有首尾有圆角和底色，中间那行是"光秃秃"的。

---

## 六、动效规范

### 6.1 入场揭示（Reveal）

```css
.js .reveal {
  opacity: 0;
  transform: translateY(22px);
  transition: opacity .62s var(--ease-out),
              transform .62s var(--ease-out);
}
.js .reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}
/* 过渡结束后摘掉合成层，让浏览器按真实分辨率重新光栅化 */
.js .reveal.is-settled {
  opacity: 1; transform: none; transition: none;
}
```

- 由 `IntersectionObserver` 驱动（`threshold: 0.06`）
- 支持 `data-delay="220"` 属性做错峰

### 6.2 动效参数总表

| 交互类型       | 动效                               | 时长   | 缓动                          |
| -------------- | ---------------------------------- | ------ | ----------------------------- |
| 按钮悬停       | `skewX + translateY(-2px)`         | 120ms  | `ease`                        |
| 按钮按下       | `scale(.96)`                       | 120ms  | `ease`                        |
| 卡片悬停       | 阴影加深                           | 200ms  | `ease`                        |
| 卡片按下       | `scale(.98)`                       | 150ms  | `ease`                        |
| 整页翻页       | `translateY(-100%)`                | 780ms  | `cubic-bezier(.65,.05,.36,1)` |
| 入场揭示       | `translateY(22px) → 0` + fade      | 620ms  | `cubic-bezier(.22,.61,.36,1)` |
| 详情入场       | `translateY(16px) scale(.985) → 1` | 420ms  | `cubic-bezier(.22,.61,.36,1)` |
| 列表项错峰入场 | `translate 0 14px → 0`             | 420ms  | 同上，延迟 `i * 55ms`         |
| 弹窗进场       | `scale(.95) translateY(10px) → 1`  | 300ms  | `cubic-bezier(.22,.61,.36,1)` |
| 面板滑入       | `translateX(100%+24px) → 0`        | 380ms  | `cubic-bezier(.22,.61,.36,1)` |
| Toast 显示     | `translate(-50%,-10px) → 0`        | 250ms  | `cubic-bezier(.22,.61,.36,1)` |
| Tooltip 显示   | `translateY(6px) → 0`              | 250ms  | `cubic-bezier(.22,.61,.36,1)` |
| 骨架屏闪烁     | `background-position` 移动         | 1400ms | `ease` 无限循环               |
| 主题切换       | `blur(20px) scale(1.015) → blur(0) scale(1)` + fade | 550ms | `cubic-bezier(.65,.05,.36,1)` |
| 头像悬停       | `rotate(360deg)`                   | 900ms  | `cubic-bezier(.22,.61,.36,1)` |
| 呼吸光环       | `scale(.86) → 1.16` + opacity      | 1500ms | `ease-in-out` 无限循环        |
| 状态点脉冲     | `box-shadow` 由 0 扩散至 8px 后消散 | 2000ms | `ease-in-out` 无限循环        |
| 网格卡片入场   | `translate 0 14px → 0` + fade      | 500ms  | 同上，延迟 `calc(var(--i) * 45ms)` |

### 6.3 动效原则

1. **只用 GPU 加速属性**：`transform`、`opacity`
2. **避免 `transform` 冲突**：列表项入场用独立的 `translate` 属性而非 `transform`，否则会覆盖 `is-active` 的位移
3. **动画期间锁定输入**：翻页、弹窗、状态切换均有锁
4. **动效降级**：`@media (prefers-reduced-motion: reduce)` 下时长归零、`.reveal` 直接可见、骨架屏停动

### 6.4 主题切换过渡（模糊溶解）

换肤如果"啪"一下就完成，会显得廉价。加一层"新主题从模糊中浮出"的过渡，成本极低但质感提升明显。优先用 **View Transitions API**，不支持则退化到"旧底色盖住 → 淡出"：

```css
/* 新主题从模糊溶解中浮出 */
::view-transition-old(root) { animation: none; mix-blend-mode: normal; }
::view-transition-new(root) {
  animation: theme-blur-dissolve .55s cubic-bezier(.65, .05, .36, 1) both;
}
@keyframes theme-blur-dissolve {
  from { opacity: 0; filter: blur(20px); transform: scale(1.015); }  /* 略放大，防模糊边缘透出旧内容 */
  to   { opacity: 1; filter: blur(0);    transform: scale(1); }
}

/* 兜底层：旧底色铺满 → 淡出，露出新主题 */
.theme-dissolve {
  position: fixed; inset: 0;
  z-index: 999998;
  pointer-events: none;
  opacity: 1;
  transition: opacity .45s cubic-bezier(.65, .05, .36, 1);
}
```

```js
if (prefersReducedMotion()) {
  apply(theme, true);                                  // 尊重系统设置，直接切
} else if (typeof document.startViewTransition === 'function') {
  document.startViewTransition(() => apply(theme, true));
} else {
  const overlay = document.createElement('div');
  overlay.className = 'theme-dissolve';
  overlay.style.background = getComputedStyle(document.body).backgroundColor;
  document.body.appendChild(overlay);
  void overlay.offsetWidth;                            // 强制回流，确保起始态生效
  apply(theme, true);                                  // 有遮罩挡着，瞬切看不见
  requestAnimationFrame(() => { overlay.style.opacity = '0'; });
  setTimeout(() => overlay.remove(), 550);
}
```

**三个必须做的配套**：

1. **防闪白预置脚本**：主题判定必须在 `<head>` 的样式之前同步执行，否则首帧一定是浅色然后闪一下：
   ```html
   <script>
   (function(){try{
     var s = localStorage.getItem('theme');
     var dark = s ? s === 'dark'
                  : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
     document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
   }catch(e){document.documentElement.setAttribute('data-theme','light');}})();
   </script>
   ```
2. **跟随系统**：用户没手动选过时，监听 `matchMedia('(prefers-color-scheme: dark)').change` 自动切换；一旦手动选择过就写 `localStorage` 并停止跟随。
3. **同步 `theme-color` meta**：移动端浏览器地址栏颜色要跟着换，否则上下两条色带割裂。

> 主题状态**只认 `data-theme` 属性**，不要多套 `class` 混用。所有组件样式统一写 `:root[data-theme="dark"] .xxx`，一处来源、零歧义。

---

## 七、响应式策略

### 7.1 断点总览

| 断点                              | 典型影响                                           |
| --------------------------------- | -------------------------------------------------- |
| `≤ 250px`                         | 超极窄屏：横向按钮组整体改为纵向堆叠               |
| `≤ 340px`                         | Logo 缩窄、站点名缩小，保住标题不换行              |
| `≤ 360px`                         | 极窄屏：控件进一步压缩                             |
| `≤ 420px`                         | 按钮组保持并排但等分宽度、斜角收到 `-4deg`         |
| `≤ 480px`                         | 倾斜角收敛；弹窗价格区转纵向；Master-Detail 推入式 |
| `481–640px`                       | 横向滚动条模式（列表变底部横滑）                   |
| `≤ 640px`                         | 顶栏内边距收紧；次要资源隐藏；缩略图收窄           |
| `641–900px`                       | 平板竖屏：能力参数两栏压缩                         |
| `≤ 705px`                         | 顶栏资源栏只保留首项                               |
| `≤ 860px`                         | 侧栏 + 主内容转单列                                |
| `≥ 861px`                         | 侧栏粘性定位                                       |
| `900–1366px` + landscape          | 平板横屏：保持两列，左列收窄                       |
| `landscape` + `max-height: 560px` | 矮横屏：紧凑两栏，覆盖手机档规则                   |

> **断点不是越多越好。** 上表里 250 / 340 / 420 这三档属于"防御性断点"——正常用户不会用到，但一旦有人用分屏、浏览器缩放、折叠屏，它们就是"界面没崩"和"界面稀烂"的区别。写它们只需要 5 行 CSS，性价比极高。

### 7.2 响应式原则

- **内容优先**：窄屏先保证主体内容完整，次要信息可折叠
- **顺序调整**：使用 `order` 属性在窄屏调整显示顺序
- **触控友好**：所有可点击元素触控区 ≥ 44 × 44px
- **安全区适配**：底部固定元素加 `env(safe-area-inset-bottom)`

---

## 八、无障碍（A11y）

### 8.1 必查项

- 所有图标按钮带 `aria-label`
- 弹窗支持 `Esc` 关闭 / `Enter` 确认
- 导航项带 `aria-current` 状态
- 可点击卡片带 `tabindex="0"` + `role="link"`，支持 `Enter` / `Space`
- Toast 使用 `role="status"` + `aria-live="polite"`
- 选项卡使用 `role="tablist"` / `role="tab"` + 方向键导航
- 文字与背景对比度 ≥ 4.5:1（WCAG AA）
- `prefers-reduced-motion` 下所有动效正确降级

### 8.2 本系统的额外注意项

倾斜 + 玻璃 + 彩色这套视觉语言有几个"天生的无障碍坑"，必须单独处理：

| 坑 | 处理 |
| --- | --- |
| 主题切换按钮含义不明 | `aria-pressed` 表示当前是否深色，`aria-label` 说明"点下去会变成什么" |
| 状态只靠颜色区分 | 在线 / 离开 / 忙碌 / 离线除色点外必须有**文字**，色盲用户靠字不靠色 |
| `focus-visible` 被 `:active` 缩放吃掉 | 可点击卡片加 `outline: 2px solid var(--color-primary); outline-offset: 2px` |
| 装饰层干扰读屏 | 纯装饰的 `::before/::after`、氛围层、纹理不需要无障碍标记（伪元素本就不进可访问树），但真实 DOM 装饰块要 `aria-hidden="true"` |
| 自定义光标覆盖输入区 | `input/textarea/[contenteditable]` 必须 `cursor: auto`，否则用户看不到插入点 |
| 倾斜文字的可读性 | 倾斜只用于**短标签、按钮、数值**；正文永远不倾斜 |
| 玻璃面板对比度不足 | 半透明底下的文字对比度要按**最坏情况**（底下是最花的内容时）校验 |
| Toast 遮挡焦点 | `role="status"` + `aria-live="polite"`，且 `pointer-events: none` 不抢焦点 |

---

## 九、实现指南

### 9.1 令牌集中管理

所有视觉参数通过 CSS 变量在 `:root` 声明，组件只引用变量，**不写裸值**。改一处即可全局换肤。

### 9.2 倾斜按钮的实现要点

1. 状态叠加必须在同一 `transform` 中，否则倾斜失效
2. 触摸设备需用 `@media (hover: none)` 锁死 hover 副作用
3. 移动端可收敛倾斜角，避免视觉过激

### 9.3 Tooltip 传送门模式

Tooltip 若留在原 DOM，会被祖先 `overflow: hidden` 裁剪。解决方案：

```js
document.body.appendChild(tooltip);
// 用 getBoundingClientRect() 计算位置，position: fixed 定位
```

### 9.4 滚动位置管理

整页分页 + 页内滚动的组合下：

- 翻页后 `pages[current].scrollTop = 0`
- Master-Detail 切换视图时**先记录再恢复**（DOM 被重建）
- 切换前 `blur()` 掉聚焦元素，避免被隐藏后自动滚动

### 9.5 骨架屏

```css
.skeleton {
  background: linear-gradient(90deg, #EEF2F6 25%, #F8FBFD 37%, #EEF2F6 63%);
  background-size: 400% 100%;
  animation: sk 1.4s ease infinite;
}
@keyframes sk {
  0%   { background-position: 100% 50%; }
  100% { background-position: 0 50%; }
}
```

### 9.6 玻璃拟态与降级

这套 UI 里"毛玻璃"出现得很频繁（顶栏、下拉菜单、Toast、页脚、Tooltip）。三个数值决定它的成败：

```css
.glass {
  background: rgba(255, 255, 255, .92);          /* 1. 底：不透明度 0.88–0.96 */
  -webkit-backdrop-filter: blur(14px);           /* 2. 模糊半径 4–16px */
  backdrop-filter: blur(14px);
  border: 1px solid rgba(0, 0, 0, .05);          /* 3. 一道极淡的边，界定边界 */
}
```

| 场景 | 底不透明度 | 模糊 |
| --- | --- | --- |
| 顶栏（内容从其下滚过） | `.92` | `14px` |
| 下拉菜单 / Toast | `.92–.96` | `14px` |
| 页脚（大面积玻璃） | `.55` + `saturate(180%)` | `16px` |
| 弹窗遮罩层 | `rgba(0,0,0,.4)` | `4px` |
| Tooltip（浮在内容上） | `#fff` 实色 | 不用 |

**必须写降级**，否则老浏览器上文字直接压在花哨内容上：

```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: rgba(255, 255, 255, .92); }   /* 退化为近乎实色 */
}
```

> `-webkit-` 前缀仍然要写。Safari 至今仍需前缀，而 Safari 恰好是"毛玻璃失效后最难看"的浏览器。

### 9.7 深色模式落地五步

不要试图一次性把全站翻完，按这个顺序做，每步都能独立验证：

1. **建变量层**：在 `:root[data-theme="dark"]` 里覆盖全部颜色 / 阴影令牌（见 2.8）
2. **清硬编码**：全局搜 `#fff`、`#333`、`#000`、`rgba(18,138,250`，逐个换成变量或深色专用覆盖
3. **补特例**：Logo 反色、缩略图压暗、主按钮降亮、玻璃底换暗色（见 2.8 清单表）
4. **调层级**：暗色下三级背景（页面 < 卡片 < 次级块）的明度差要拉开，否则卡片"糊"在背景里
5. **回归**：切深色把每个页面过一遍，专挑"发光 / 纯白 / 纯黑文字 / 看不见的图标"

### 9.8 多格式资源回退

图片与音频都用 `<picture>` / 多 `<source>` 做**从新到旧**的回退，别只给一种格式：

```html
<picture>
  <source srcset="avatar.avif" type="image/avif">
  <source srcset="avatar.webp" type="image/webp">
  <img src="avatar.png" alt="头像" width="96" height="96">
</picture>
```

| 类型 | 优先 → 回退 |
| --- | --- |
| 图片 | `avif` → `webp` → `png / jpg` |
| 音频 | `opus` → `ogg` → `mp3` → `m4a` |

> 圆形头像的经典坑：给 `<picture>` 和 `<img>` 都要设 `width/height: 100%` + `object-fit: cover`，只设 `<img>` 不设 `<picture>` 时，某些浏览器会按 `<picture>` 的默认行内尺寸留出空隙。

### 9.9 点击粒子特效（可选）

如果要加"点击 / 拖尾"粒子来强化游戏感，**封装成可实例化的类**而不是全局污染，并让主题色跟着切换：

```js
const fx = new ClickFX();
fx.updateConfig({ trailAlways: true });          // 拖尾常开
fx.setCompositingReference({ hostCompositing: 'screen' });

function applyFxTheme() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  fx.setThemeColor(dark ? '#3b556d' : '#80c1ff'); // 深色下换成柔和蓝，避免刺眼
}
applyFxTheme();
new MutationObserver(applyFxTheme).observe(document.documentElement, {
  attributes: true, attributeFilter: ['data-theme']
});
```

**约束**：粒子层必须 `pointer-events: none`；`prefers-reduced-motion` 下直接不初始化（不是"减少"而是"关闭"）；移动端默认关掉，否则每次点击都掉帧。

---

## 十、设计检查清单

### 视觉检查

- [ ] 所有按钮统一圆角、高度、倾斜角
- [ ] 卡片统一圆角、阴影、内边距
- [ ] 颜色全部走 CSS 变量，无裸值
- [ ] 文字层级清晰：Display / H1 / H2 / Body / Caption / Micro
- [ ] 图标风格统一（扁平、线性、单色）
- [ ] 元素间距遵循 8px 基准网格
- [ ] 半透明主色叠加用于底色，而非实色浅蓝

### 交互检查

- [ ] 所有可点击元素有悬停 / 按下状态反馈
- [ ] 按钮点击有缩放反馈
- [ ] 页面切换有平滑过渡
- [ ] 翻页动画期间有输入锁
- [ ] 加载状态有骨架屏或旋转指示器
- [ ] 操作反馈有 Toast 提示
- [ ] Tooltip 会上下自动翻转避让，不被容器裁剪
- [ ] 触控区域 ≥ 44 × 44px

### 实现检查

- [ ] 颜色、圆角、阴影、缓动全部使用 CSS 变量
- [ ] 组件命名遵循 BEM，支持复用
- [ ] 动效只使用 GPU 加速属性
- [ ] 列表项入场使用独立 `translate` 属性
- [ ] 响应式覆盖手机竖屏 / 手机横屏 / 平板 / 桌面
- [ ] `prefers-reduced-motion` 下动效正确降级
- [ ] 触摸设备 `:hover` 副作用已处理
- [ ] 自定义光标在输入区正确回退
- [ ] 令牌命名统一（语义命名与颜色意象命名不混用）
- [ ] 氛围层 `position: fixed` + `pointer-events: none` + 正确层级

### 深色模式检查

- [ ] 切换主题**无闪白**（预置脚本在样式前执行）
- [ ] 跟随系统偏好，且手动选择后不被系统覆盖
- [ ] 所有硬编码色值已清除（`#fff` / `#333` / 彩色 `rgba`）
- [ ] 有色发光阴影已换成黑底投影
- [ ] 主按钮亮度已压低，不再"手电筒"
- [ ] 彩色缩略图已叠暗色遮罩
- [ ] 网格 / 斜纹纹理透明度已降低
- [ ] 玻璃面板换成暗色半透明底并提高不透明度
- [ ] 单色 Logo / 图标在暗底可见（反色或换色）
- [ ] 三级背景明度差足够，卡片不"糊"在背景上
- [ ] `theme-color` meta 随主题同步
- [ ] 原生控件已暗色（`color-scheme: dark`）

---

## 十一、附录

### 11.1 快速上手

1. **复制令牌**：将第二章的 `:root` 变量粘贴到项目
2. **按需换肤**：替换主色四值（`primary / hover / active / light`）即可
3. **加背景氛围层**：抄 2.9 的 `body::before / ::after`，这一步 30 秒，但氛围感提升最明显
4. **加深色模式**：抄 2.8 的 `:root[data-theme="dark"]` 覆盖块 + `head` 里的防闪白预置脚本，再对照 2.8 的适配清单清一遍硬编码色
5. **引入基础组件**：从第三章挑需要的组件，直接复制样式
6. **组合布局**：从第五章选择布局模式（整页分页 / 侧栏 / Master-Detail / 自适应网格）
7. **加入动效**：从第六章挑动效，配合 `IntersectionObserver` 驱动；主题切换用 6.4 的模糊溶解
8. **收尾三件套**：自定义光标（4.14）、滚动条（4.13）、玻璃拟态降级（9.6）

### 11.2 参考资源

- 《蔚蓝档案》游戏内 UI（原始视觉灵感来源）
- 本项目（`index.html` / `ttwe77.html` / `links.html` / `status/index.html` / `blog/*.html`）的实际工程实现——本文档中的令牌值、组件结构与动效参数均可在上述文件中找到对应代码

### 11.3 文档与代码的同步约定

- 本文档只收录**可复用的通用模式**，项目特有的业务文案、具体内容、私有资源不写入
- 组件命名统一用 BEM（`block__element--modifier`），与文档保持一致，便于对照
- **若实现与文档冲突，以代码为准，并回写文档**——文档落后于代码是常态，但"知道它落后"比"假装它准确"重要得多

---

*本设计系统为通用参考，所有组件与令牌均可按项目需要替换。若实现与文档冲突，以代码为准，并回写文档。*