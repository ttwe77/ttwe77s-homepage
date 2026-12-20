# 蔚蓝档案风格 UI 设计参考文档

> 版本：v2.3
> 类型：通用设计系统参考 / 可复用组件库规范
> 适用范围：所有采用"清新蓝白 + 扁平卡片 + 锐利倾斜"风格的前端项目
> 参考来源：《蔚蓝档案》游戏 UI、社区复刻项目、本项目实际工程实践

> **v2.3 更新要点**：按钮 `.btn` 的圆角单独收紧为 `5px`（3.1，不动 `--radius-lg` 令牌，令牌仍为 `12px`）；**新增 5.1「文字发虚的四个坑」**——常驻 `will-change: transform`、百分比位移算出半像素（`-2476.8px`）、`animation-fill-mode: both` 不释放图层、小数行高（`24.03px`），同步修正 5.1 核心实现、6.2 翻页参数、6.3 动效原则（新增第 6、7 条）与第十节实现检查清单；强调使用滚动条美化；**`--color-warning` 由 `#FFD84D` 改为 `#FFD340`**（2.1 令牌表 + 2.8 深色 `:root` 同步，4.12 红黄绿灯的黄点为装饰色故保留旧值）；**新增 5.5「重点文字高亮（渐变下半划线）」**——用 `linear-gradient(180deg, transparent 62%, 高亮色 62%)` 硬切给关键句划一道荧光笔，默认 `--color-warning`、可换 `--color-primary-light`；**新增 2.8.3「深色下禁用 `--color-primary`」**——深色作用域内的组件样式一律不得引用 `--color-primary`，铺面改 `--color-primary-surface`，正文 / 链接 / 强调字改用新增的文字令牌（`--color-text-link` `#60A5FA`、`--color-text-link-underline` `#4879B5`、`--color-text-emphasis` `#8FD8FF`、`--color-text-icon` `#AFC4DD`，取值对齐 `tools/genblog/sample.html` 的深色实现），并同步收窄 2.8.1 亮度表、深色适配清单与第十节深色检查清单

> **v2.2 更新要点**：把"主题切换"从一句话补成可落地规范——新增**深色 / 浅色切换过渡动画**的完整实现、时序与验收（6.4 重写），新增**SVG 图标规范 + 本项目图标清单**（3.10），重写**主题切换按钮**的成对图标写法（4.10），新增**深色亮度红线与大面积色块压暗令牌**（2.8.1）、**媒体遮罩组件**（4.19）；明确深色下"小面积可亮、大面积必须压暗"的分工，并把头像压暗规则（`.sidebar-avatar img` 的 `brightness(.78) saturate(.88)`）写成硬性要求。

> **v2.1 更新要点（保留）**：补齐深色模式令牌与适配清单（2.8）、背景氛围层（2.9）、字体加载与子集策略（2.2.1）；新增状态点 / 数值增减器 / 等宽信息块（3.7–3.9）、资源栏 / 代码块 / 滚动条 / 光标 / 回到顶部 / 对话气泡 / 立绘名牌 / 页脚（4.9–4.18）、自适应网格与长文排版（5.4–5.5）、主题切换模糊溶解（6.4）、玻璃拟态降级与深色落地流程（9.6–9.9）；令牌补充"语义命名 ↔ 颜色意象命名"对照表。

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

#### 主题色（推荐青蓝系）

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
| `--color-warning` | `#FFD340` | 星级、稀有度 |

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
| `--radius-lg`   | `12px`   | 卡片、弹窗内模块（按钮除外，见 3.1） |
| `--radius-xl`   | `16px`   | 弹窗外框、大面板         |
| `--radius-full` | `9999px` | 头像、状态点、Toast      |

> `--radius-lg` 在 v2.3 保持 `12px` 不变。唯一的例外是**按钮 `.btn`**：圆角单独写死 `5px`（见 3.1），不跟随令牌。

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
  --color-warning: #FFD340;

  /* 投影换黑底，去掉彩色发光 */
  --shadow-card:       0 2px 8px rgba(0, 0, 0, .38);
  --shadow-card-hover: 0 4px 16px rgba(0, 0, 0, .5);

  /* ===== 深色专用：主色变体 =====
     硬规则：深色下组件样式一律禁止引用 --color-primary。
     上面的定义只为兼容 rgba() 混色保留，不再是任何可见元素的颜色来源。
     原来写 --color-primary 的地方：
       铺面 / 背景 / 描边 → --color-primary-surface 及 hover / active
       正文 / 链接 / 强调字 → --color-text-* / --color-text-link / --color-text-emphasis
     完整替换表见 2.8.3。 */
  --color-primary-surface:        #2277A5;  /* 主按钮底、大片色块、主色描边 */
  --color-primary-surface-hover:  #2E8CBD;
  --color-primary-surface-active: #1C6087;
  --color-primary-muted:          #3992C4;  /* 渐变标题起笔色，不要用 #4FB8F0 */

  /* 文字专用：不再从主色派生（取自 tools/genblog/sample.html 的深色实现） */
  --color-text-link:           #60A5FA;  /* 正文链接 */
  --color-text-link-underline: #4879B5;  /* 链接下划线 */
  --color-text-emphasis:       #8FD8FF;  /* strong / chip / 1–2 字强调 */
  --color-text-icon:           #AFC4DD;  /* 功能性图标 / 描边默认色 */

  /* 图片 / 封面 / 立绘的遮罩色，配合 4.19 使用 */
  --overlay-media:        rgba(0, 0, 0, .42);
  --overlay-media-strong: rgba(0, 0, 0, .65);
}
```

#### 2.8.1 深色亮度红线（"颜色不能太亮"的量化标准）

深色模式最常见的翻车不是"看不清"，而是"太亮、发光、刺眼"。把下面这张表当成硬约束，改稿时逐条对：

| 层级 | 占屏面积 | HSL 亮度 L 上限 | 允许用色 | 禁止 |
| --- | --- | --- | --- | --- |
| 页面底色 | 全屏 | ≤ 12% | `#12161F` | 任何带蓝的中灰 |
| 卡片 / 面板 | 大块 | ≤ 18% | `#1B2230` | 纯黑 `#000`（会死黑，层次全丢） |
| 次级块 / 输入区 | 中块 | ≤ 24% | `#232B3A` | 用主色铺底 |
| 主按钮 / 大面积主色 | 中块 | ≤ 48% | `--color-primary-surface` `#2277A5` | `#4FB8F0` 直接铺底（手电筒） |
| 渐变大标题 | 小面积但高对比 | ≤ 63% | `#3992C4 → #64B2DC` | 从 `#4FB8F0` 起笔 |
| 图标 / 链接 / 1–2 字强调 | 小面积 | 可到 65% | `--color-text-link` `#60A5FA` / `--color-text-emphasis` `#8FD8FF` | 直接引用 `--color-primary`；加 `text-shadow` 发光 |
| 图片 / 头像 / 封面 | 任意 | 滤镜 `brightness` ≤ 0.82 | `brightness(.78) saturate(.88)` | 原图直出 |
| 投影 | — | — | `rgba(0,0,0,.38–.5)` | 彩色发光 `rgba(主色,.25)` |

> 表中的 L 指 **HSL 的 Lightness**（`hsl()` 第三个值），用来判断"这块颜色看起来有多亮"足够直观；它不是 WCAG 相对亮度，做无障碍对比度校验时另按 4.5:1 单独算，两者别混。

三条判断口诀：

1. **能铺满一片的颜色，亮度砍半**——强调色是"点"，不是"面"
2. **暗底上不要用纯白文字**——`#EAF2FA` 比 `#FFF` 柔和，长时间看不发毛边
3. **宁可暗一档，不要亮一分**——暗了还能加对比，亮了只能重做

> 反例：`--color-primary` 在深色下被提到 `#4FB8F0`，**不是**给组件用的——深色下它被整体禁用（见 2.8.3）。铺面用 `--color-primary-surface`，文字和链接用 `--color-text-link` / `--color-text-emphasis`。index.html 里 `.btn--primary` 在深色下被单独压到 `#2277a5`，就是这个道理。

为了让组件可以"无脑"引用 surface，浅色下给它一个回落到主色的默认值：

```css
/* 浅色：surface = 主色；深色块里再覆盖成 #2277A5 */
:root { --color-primary-surface: var(--color-primary); }
```

这样按钮只写 `background: var(--color-primary-surface)`，浅色自动是青蓝、深色自动压暗，不需要在组件里写两套。

#### 2.8.2 深色遮罩：别让图片"跳出来"

令牌只能管住 CSS 色块，管不住图片。所有亮色图片在暗底上都会变成"灯泡"，必须压暗或盖遮罩。**这是硬性要求，不是可选优化。**

```css
/* ① 头像：滤镜压暗 + 降饱和（本项目 .sidebar-avatar 的实际写法，必须有） */
:root[data-theme="dark"] .sidebar-avatar img {
  filter: brightness(.78) saturate(.88);
}

/* 头像外圈也要跟着换深色描边 + 黑投影，否则白圈在暗底上像没关的灯 */
:root[data-theme="dark"] .sidebar-avatar {
  border-color: var(--color-bg-soft);
  box-shadow: 0 12px 28px rgba(0, 0, 0, .45);
}

/* ② 渐变缩略图：在渐变上叠一层黑，不用额外 DOM（本项目对应 .work__thumb） */
:root[data-theme="dark"] .thumb {
  background:
    linear-gradient(rgba(0, 0, 0, .40), rgba(0, 0, 0, .65)),
    linear-gradient(135deg, var(--c1), var(--c2));
}

/* 缩略图上的网格纹理同步降到 0.2，否则暗底上全是"雪花" */
:root[data-theme="dark"] .thumb::after {
  opacity: .2;
}

/* ③ 单色 Logo：反色后再转回原色相 */
:root[data-theme="dark"] .brand__mark img {
  filter: invert(1) hue-rotate(180deg) brightness(1.2);
}
```

**滤镜的三个坑**：

| 坑 | 说明 | 处理 |
| --- | --- | --- |
| `filter` 创建新的层叠上下文 | 父级 `z-index` 可能失效 | 头像这种独立元素无妨；若遮罩元素里有 `position: fixed` 子级，改用 `::after` 遮罩方案 |
| 给 `filter` 加 `transition` | 主题切换时背景已经换了，图片还在"慢慢变暗"，割裂感极强 | **不要**给 `filter` 加过渡，交给 6.4 的整页快照统一处理 |
| `filter` 与 `transform` 同时存在 | 头像 hover 要 `rotate(360deg)` | 两个属性互不冲突，可以共存；但 `will-change` 只写 `transform`，别把 `filter` 也塞进去 |

> 压暗程度参考：`brightness(.78)` 是"能看清但不出挑"的甜点值。低于 `.7` 图片变煤球，高于 `.9` 等于没压。饱和度同步降到 `.88`，避免暗底下彩色噪点过艳。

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
| 头像 / 图片 | 亮图在暗底突兀 | `filter: brightness(.78) saturate(.88)` 压暗（见 2.8.2） |
| 大面积主色 | 主色铺底的按钮 / 色块像手电筒 | 换 `--color-primary-surface`（`#2277A5`），别用 `--color-primary` |
| 组件里直接引用 `--color-primary` | 深色下按钮底、链接、图标全变成亮青 `#4FB8F0` | 一律禁引用，按 2.8.3 的替换表改掉 |
| 渐变标题 | 亮青渐变在暗底发光 | 起笔色压到 `#3992C4`，终点不超过 `#64B2DC` |
| 图片遮罩缺失 | 缩略图 / 立绘 / 封面亮得"跳出来" | 叠 `rgba(0,0,0,.42–.65)` 遮罩或滤镜，见 4.19 |

> **判断标准**：把页面切到深色，只做"能看清"是不够的——所有发光、所有纯白、所有纯黑文字都该被重新审一遍。刺眼比看不清更常见。

#### 2.8.3 深色下禁用 `--color-primary`

> **硬规则**：`:root[data-theme="dark"]` 作用域内的组件样式**一律禁止引用 `--color-primary`**。它在深色令牌块里保留定义，仅为兼容 `rgba()` 混色与旧代码，不再是任何可见元素的颜色来源；凡是原来写 `--color-primary` 的地方，全部按下表替换。

| 原用法 | 深色替换 | 取值 / 说明 |
| --- | --- | --- |
| 按钮底、色块、胶囊底、进度填充等"面" | `--color-primary-surface` / `-hover` / `-active` | `#2277A5` / `#2E8CBD` / `#1C6087`，见 2.8.1 |
| 正文、次要说明 | `--color-text-body` / `--color-text-secondary` | `#C6D2E0` / `#93A3B8` |
| 正文链接 | `--color-text-link`，下划线用 `--color-text-link-underline` | `#60A5FA` + `#4879B5` |
| `strong` / chip / 1–2 字强调 | `--color-text-emphasis` | `#8FD8FF` |
| 功能性图标 / 描边 | `--color-text-icon`；确需"主色感"时用 `--color-primary-surface` | `#AFC4DD` |
| 渐变大标题 | `--color-primary-muted` | 起笔 `#3992C4`，见 2.8.1 |

> 文字这一列的取值全部来自 **`tools/genblog/sample.html` 的深色分支**（`.article-body a:not(.chip)` → `#60a5fa`、`strong` / `.chip` → `#8FD8FF`、`.icon-btn` → `#AFC4DD`），不是新造的色值；正文 / 次要文字沿用 2.8 已有的 `--color-text-*`。

```css
/* 错：深色下把主色写进组件 */
:root[data-theme="dark"] .btn--primary   { background: var(--color-primary); }
:root[data-theme="dark"] .article-body a { color: var(--color-primary); }

/* 对：面用 surface，文字用文字令牌 */
:root[data-theme="dark"] .btn--primary   { background: var(--color-primary-surface); }
:root[data-theme="dark"] .article-body a { color: var(--color-text-link); }
```

> 参考实现备注：`tools/genblog/parts/style.css` 是 `sample.html` 的切分产物，深色链接配色只写在头部「深色模式适配」一处（`#60A5FA` + `#4879B5` 下划线）。曾经在文件末尾追加过一条 `color: #2b51ff` 的同选择器覆盖（注释误写为"普通链接改为黄色"），在 `#12161F` 上只有约 3.3:1、达不到正文 4.5:1，已删除。**不要再补同类末端覆盖**，改配色只改那一处。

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
  /* v2.3：按钮圆角单独收紧为 5px，不跟随 --radius-lg（12px），边角更锐利 */
  border-radius: 5px;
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
| Primary   | `--color-primary-surface` | `#fff`            | 无                                  |
| Secondary | `--color-bg-white` | `--color-primary` | `1.5px solid --color-primary-light` |
| Ghost     | `rgba(主色,.08)`  | `--color-primary` | 无                                  |
| Danger    | `--color-danger`  | `#fff`            | 无                                  |

> **深色注意**：Primary 的底色统一用 `--color-primary-surface`——浅色下它回落到 `--color-primary`，深色下自动变成 `#2277A5`；如果直接写 `--color-primary`，深色下 `#4FB8F0` 铺满按钮就是手电筒。Secondary 用 `--color-bg-white` 令牌，深色下会自动变暗，**不要**写死 `#fff`。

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
4. **按钮圆角写死 `5px`**（v2.3）：不要改成 `var(--radius-lg)`——`--radius-lg` 是 `12px`，给卡片 / 面板用的；按钮单独收紧到 `5px` 更贴合游戏原作的锐利边角。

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

### 3.10 SVG 图标（Icon）

本系统**不使用图标字体，单色功能性图标也不给 `<img src="*.svg">` 用**。所有功能性图标一律内联 SVG，理由只有一条但足够致命：只有内联 SVG 才能用 `currentColor` 跟着主题走。 `<img>` 引入的 SVG 是"死"的，深色模式下你得准备两套图，或者给它套 `filter`——两条路都比内联麻烦。

> 例外：AP / 金币 / 青曜石这类**本来就多色**的资源图标，用 `<img src="*.svg">` 完全没问题——它们不需要跟随主题变色，硬改成内联反而增加维护成本。

#### 基础模板（复制这一份就够了）

```html
<svg width="22" height="22" viewBox="0 0 24 24"
     fill="none" stroke="currentColor" stroke-width="2"
     stroke-linecap="round" stroke-linejoin="round"
     aria-hidden="true" focusable="false">
  <path d="…" />
</svg>
```

六条硬性约定，少一条都会在某个主题下翻车：

| 约定 | 值 | 原因 |
| --- | --- | --- |
| `viewBox` | `0 0 24 24`（品牌图标除外） | 统一网格，换图标不换尺寸 |
| `fill` | `none` | 线性图标的基础；实心品牌图标才用 `currentColor` |
| `stroke` | `currentColor` | **绝对禁止** `#333` / `#fff` 硬编码，深色下会直接消失 |
| `stroke-width` | `2`（小尺寸按表补偿） | 见下方线宽表 |
| `stroke-linecap` / `linejoin` | `round` | 圆头是这套 UI 的"柔和"来源，方头会显得廉价 |
| `aria-hidden` / `focusable` | `"true"` / `"false"` | 图标是装饰，语义由父级按钮的 `aria-label` 承担；`focusable="false"` 防 IE / 旧 Edge 把 SVG 拉进 Tab 序列 |

#### 尺寸与线宽档位

| 场景 | 尺寸 | 线宽 | 说明 |
| --- | --- | --- | --- |
| 顶栏图标按钮（主题 / 音乐 / 菜单） | `22 × 22` | `2` | 主视觉档，不要小于 20 |
| 资源栏 "+" 按钮 | `18 × 18` | `3` | 小尺寸加粗补偿，否则细得看不见 |
| 下拉菜单项 | `15 × 15` | `2.2` | 与 13–14px 文字同排，需略粗 |
| 行内按钮 / 徽章关闭 | `14 × 14` | `2.6` | 越小越要粗，这是光学补偿不是审美 |
| Chip 内联图标 | `12 × 12` | `2.6` | 同上 |
| 品牌 / 第三方图标 | `13–15` | `fill` | B 站 / Gitee / 状态页用 `viewBox="0 0 1024 1024"` + `fill="currentColor"` |

> 规律：**尺寸越小，线宽越大**。22px 用 2px 刚好，15px 还用 2px 就会"发灰"；这不是强迫症，是人眼在小于 16px 时对细线的辨识度骤降。

#### 本项目图标清单（可直接抄路径）

线性图标（`fill="none" stroke="currentColor"`，`viewBox="0 0 24 24"`）：

| 名称 | 用途 | 路径 / 图元 |
| --- | --- | --- |
| `sun` | 主题切换 · 浅色态 | `<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>` |
| `moon` | 主题切换 · 深色态 | `<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>` |
| `music` | 音乐播放器入口 | `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>` |
| `menu` | 汉堡菜单 | `<path d="M4 7h16M4 12h16M4 17h16"/>` |
| `home` | 回到顶部 | `<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>` |
| `list` | 文章目录 | `<path d="M3 9h18"/><path d="M3 15h11"/>` |
| `type` | 字体切换 | `<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>` |
| `plus` | 资源补充 | `<path d="M12 5v14M5 12h14"/>` |
| `close` | 关闭弹窗 / 删除标签 | `<path d="M18 6L6 18M6 6l12 12"/>` |
| `chevron-left` | 上一页 | `<path d="m15 18-6-6 6-6"/>` |
| `chevron-right` | 下一页 | `<path d="m9 18 6-6-6-6"/>` |
| `arrow-right` | 跳转 | `<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>` |
| `mail` | 邮件 | `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 7l10 6 10-6"/>` |
| `rss` | RSS 订阅 | `<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1" fill="currentColor" stroke="none"/>` |
| `link` | 友情链接 | `<path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 4.5"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L12.5 19.5"/>` |
| `wrench` | 实用工具 | `<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.1-2.1 2.4-2.2z"/>` |
| `doc` | 空状态 / 文章占位 | `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6"/><path d="M9 11h3"/>` |

实心品牌图标（`fill="currentColor"`）：`github`（24 网格）、`bilibili` / `gitee` / `status`（1024 网格）。品牌图标的 `viewBox` 不要强行改成 24，路径是原生的，改了会变形。

#### 图标与文字混排

```css
.menu-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.menu-item > svg {
  flex: 0 0 auto;   /* 关键：防止文字挤压图标 */
}
```

#### 深色模式下的图标三原则

1. **颜色只认 `currentColor`**：图标本身不写颜色，由父级 `color` 决定。深色下父级统一 `#AFC4DD` 或 `--color-text-secondary`。
2. **不要给图标加 `filter: drop-shadow()`**：细线 + 发光在暗底上会糊成一团，比看不清更糟。
3. **硬编码描边是必查项**：反例——弹窗关闭按钮曾经写死 `stroke="#333"`，深色下直接隐形。修正方式只有两种：

```css
/* 首选：源头改成 currentColor */
.modal-close svg { stroke: currentColor; }

/* 兜底：确实改不动源码时，深色下单独覆盖 */
:root[data-theme="dark"] .modal-close svg {
  stroke: var(--color-text-secondary);
}
```

> 检查方法很土但有效：全局搜 `stroke="#`、`fill="#` 和 `stroke="rgb`，出现即视为 bug。装饰性插画除外。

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

**这个按钮必须包含三样东西：一对内联 SVG 图标、一个固定的 36×36 热区、一个随状态同步的 `aria-label`。** 少一样都算没做完。

#### 结构（照抄即可）

```html
<button class="icon-btn" id="btn-theme" type="button"
        aria-label="切换到深色模式" title="切换到深色模式" aria-pressed="false">
  <!-- 浅色态显示：太阳 -->
  <svg class="icon-btn__sun" width="22" height="22" viewBox="0 0 24 24"
       fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round"
       aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="4.5"/>
    <path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>
  </svg>
  <!-- 深色态显示：月亮 -->
  <svg class="icon-btn__moon" width="22" height="22" viewBox="0 0 24 24"
       fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round"
       aria-hidden="true" focusable="false">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>
  </svg>
</button>
```

**两个图标必须同尺寸、同 `viewBox`、同线宽。** 差 1px 都会让按钮在切换瞬间"抖一下"，而这正好发生在用户盯着看的时候。

#### 基线方案：`display` 交换（index.html 现状）

```css
.icon-btn__moon { display: none; }
:root[data-theme="dark"] .icon-btn__sun  { display: none; }
:root[data-theme="dark"] .icon-btn__moon { display: block; }
```

优点：零布局风险、零 JS 依赖、图标不会同时出现。缺点：切换是硬切，没有图标自身的过渡。

#### 推荐增强：叠层旋转淡入（可选，但强烈建议）

如果希望图标也跟着"转"一下，把 `display` 换成绝对定位叠层 + `opacity` / `transform` 过渡。**不要试图给 `display` 加 transition——它不可动画。** 注意：这一组要**替换**上面的基线三行，不是叠加；两套同时生效的话月亮永远是 `display: none`。

```css
#btn-theme { position: relative; }
#btn-theme > svg {
  position: absolute;
  inset: 0;
  margin: auto;                                  /* 在 36×36 按钮里居中 */
  transition: opacity .3s ease,
              transform .5s cubic-bezier(.22, .61, .36, 1);
}
.icon-btn__moon {
  opacity: 0;
  transform: rotate(-90deg) scale(.6);
}
:root[data-theme="dark"] .icon-btn__sun {
  opacity: 0;
  transform: rotate(90deg) scale(.6);
}
:root[data-theme="dark"] .icon-btn__moon {
  opacity: 1;
  transform: rotate(0) scale(1);
}
```

旋转方向约定：**太阳顺时针退场（+90°）、月亮逆时针退场（−90°）**，两者像同一个转盘的两面，观感才连贯。方向反了会像两个图标各转各的。

#### 状态同步（JS）

```js
function sync() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  btn.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
  btn.setAttribute('title',      dark ? '切换到浅色模式' : '切换到深色模式');
  btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  meta.setAttribute('content', dark ? '#12161F' : '#21a5e3');  // 同步移动端浏览器主题色
}
```

#### 五个易错点

| 易错点 | 后果 | 正确做法 |
| --- | --- | --- |
| 图标用 `<img src="sun.svg">` | 深色下颜色不会变，得准备两套图 | 内联 SVG + `currentColor`（见 3.10） |
| 两个图标尺寸不一致 | 切换时按钮内容跳动 | 都是 `22 × 22`，同一 `viewBox` |
| 只改图标不改 `aria-label` | 读屏用户永远不知道当前状态 | `sync()` 里同步 label / title / pressed |
| 忘记 `aria-pressed` | 辅助技术无法判断开关状态 | 深色 = `"true"` |
| 图标颜色写死 | 深色下"太阳"看不见 | 父级 `color` 控制，深色下 `#AFC4DD` |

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

### 4.13 滚动条美化（强烈建议）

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

### 4.19 媒体遮罩（Media Mask）

深色模式下最容易被忽略的一类元素：**图片**。CSS 色块有令牌管着，图片没有。头像、封面、缩略图、立绘在暗底上会变成一块块"灯泡"，比任何按钮都刺眼。

三种方案，按元素类型选，不要全站只用一种：

| 方案 | 适用 | 实现 | 代价 |
| --- | --- | --- | --- |
| A · 滤镜压暗 | 头像、单张照片、立绘 | `filter: brightness(.78) saturate(.88)` | 创建层叠上下文 |
| B · 伪元素遮罩 | 视频封面、可交互卡片 | 父级 `position: relative` + `::after` 黑色半透明层 | 需要额外一层，注意 `pointer-events` |
| C · 多层背景 | 纯 CSS 渐变缩略图 | 在渐变最上层叠黑色渐变 | 只适用于背景，不适用于 `<img>` |

#### 方案 A：滤镜压暗（头像标配）

```css
/* 深色模式：压暗头像图片本身 */
:root[data-theme="dark"] .sidebar-avatar img {
  filter: brightness(.78) saturate(.88);
}

/* 圆环同步换成深色描边 + 黑投影，否则白圈在暗底上像没关的灯 */
:root[data-theme="dark"] .sidebar-avatar {
  border-color: var(--color-bg-soft);
  box-shadow: 0 12px 28px rgba(0, 0, 0, .45);
}
```

这条规则是**硬性要求**：任何圆形头像、作者头像、评论区头像，深色下都必须有等效压暗，否则整页最亮的东西会是一张脸。

#### 方案 B：伪元素遮罩（视频封面 / 可交互卡片）

```css
.media-mask {
  position: relative;
  overflow: hidden;
}
.media-mask::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;          /* 关键：别挡住卡片点击 */
  background: transparent;
  /* 不写 transition：交给 6.4 的整页快照统一处理 */
}
:root[data-theme="dark"] .media-mask::after {
  background: var(--overlay-media, rgba(0, 0, 0, .42));
}

/* 视频封面这类"主体必须看清"的，压得更狠一点 */
:root[data-theme="dark"] .video-cover::after {
  background: var(--overlay-media-strong, rgba(0, 0, 0, .65));
}

/* 注意：.char-view 的 ::after 已经被 4.17 的中央柔光占用，
   立绘不要抢这个伪元素，直接压图片本身 */
:root[data-theme="dark"] .char-view__art {
  filter: brightness(.80) saturate(.90);
}
```

#### 方案 C：多层背景（渐变缩略图）

```css
/* 浅色：直接用渐变 */
.thumb {
  background: linear-gradient(135deg, var(--c1), var(--c2));
}

/* 深色：在最上层叠 40% → 65% 的黑色渐变，颜色还在，只是不刺眼 */
:root[data-theme="dark"] .thumb {
  background:
    linear-gradient(rgba(0, 0, 0, .40), rgba(0, 0, 0, .65)),
    linear-gradient(135deg, var(--c1), var(--c2));
}

/* 纹理同步降到 0.2，否则暗底上全是雪花 */
:root[data-theme="dark"] .thumb::after {
  opacity: .2;
}
```

#### 验收标准

- 切到深色，眯眼看整页：**最亮的元素不能是图片**，应该是主按钮或强调文字
- 头像亮度落在 `0.75–0.82` 区间：低于 `0.7` 变煤球，高于 `0.9` 等于没压
- 遮罩层 `pointer-events: none`，否则卡片点不动（这个 bug 藏得很深，因为鼠标移上去看起来一切正常）
- **不要**给 `filter` 或遮罩背景加长过渡：主题切换本身有整页快照（6.4），局部再动一次会变成"背景已经换了，图还在慢慢变暗"的割裂感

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
  /* 不要在这里写 will-change: transform —— 见下方「文字发虚的四个坑」 */
}
/* 只在滑动期间借合成层，滑完由 JS 摘掉 */
.pager__track.is-sliding {
  will-change: transform;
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

#### 文字发虚的四个坑（必看）

整页分页靠 `transform` 整体平移轨道。只要轨道上有**常驻**的 `will-change: transform`，或者位移值不是**整像素**，浏览器就会把整页当成一张位图去移动、重采样，而且静止之后不会重绘——表现是「文字有点糊、有点软，但又不至于看不清」。**字号越小越明显**（14px 的问题行、13.5px 的正文），100% 缩放下可能完全看不出来，**125% / 150% 缩放下最容易翻车**（视口高度带小数，例如 619.2px）。

| # | 坑 | 为什么发虚 | 修法 |
| --- | --- | --- | --- |
| 1 | `.pager__track` 常驻 `will-change: transform` | 轨道一直是合成层，整页被提前栅格化成位图，静止后也不重新光栅化；所有页一起糊 | 只在滑动期间加 `.is-sliding { will-change: transform }`，`transitionend` 或 `DURATION + 80ms` 定时器里移除 |
| 2 | 位移用百分比：`translate3d(0, -N * 100%, 0)` | 视口高度常是小数（125% 缩放时 619.2px），`-400%` 算出 `-2476.8px`，整页落在 0.8 像素上 | 改用**整数像素**：`-current * pages[0].offsetHeight`；`resize` 后按新页高重新对齐当前页 |
| 3 | 条目入场动画 `animation-fill-mode: both` / `forwards` + `translate` | 动画播完后 `translate` 仍归动画管，卡片图层不释放，等于给每个卡片常驻 `will-change`，嵌在小数位移的轨道里被二次重采样 | 结束态与默认态一致时一律用 `backwards`：延迟期间照样隐藏，播完立刻释放 |
| 4 | 小数行高：`13.5px × 1.78 = 24.03px` | 每行基线落在半像素上，正文行数越多越虚 | 行高直接写整像素（`line-height: 24px`）；字号尽量用整数 px |

**正确写法**：

```js
// 整数像素位移 + 只在滑动时借合成层
function goTo(target) {
  var pageH = pages[0].offsetHeight;              // 整数，如 619（不是 619.2）
  track.classList.add('is-sliding');
  track.style.transform = 'translate3d(0,' + (-target * pageH) + 'px,0)';

  clearTimeout(lockTimer);
  lockTimer = setTimeout(function () {
    locked = false;
    track.classList.remove('is-sliding');         // 滑完必须还回去
  }, DURATION + 80);
}

// 视口高度变了，重新按整数像素对齐当前页，别留下半像素偏移
resizeTimer = setTimeout(function () {
  var h = pages[0].offsetHeight;
  if (!h) return;
  track.style.transition = 'none';
  track.style.transform = 'translate3d(0,' + (-current * h) + 'px,0)';
  requestAnimationFrame(function () { track.style.transition = ''; });
}, 150);
```

```css
/* 入场动画：结束态等于默认态时用 backwards，不要 both / forwards */
.qa__item {
  animation: qa-in .42s cubic-bezier(.22, .61, .36, 1) backwards;
  animation-delay: calc(var(--i, 0) * 34ms);
}
.qa__a {
  font-size: 13.5px;
  line-height: 24px;        /* 不要写 1.78（= 24.03px） */
}
```

**自测与验收**：
- DevTools 选中 `#pager-track`，Computed 里的 `transform` 的 y 值必须是整数（`-2476`，不是 `-2476.8`），且静止时 `will-change` 为 `auto`、`.is-sliding` 已移除；
- 对比法：同区域截图，再手动把 `transform` 改成整数 / 去掉 `will-change` 重截一张，变清晰就是中招了（高频能量 / 边缘锐度会差 40%+，肉眼也能看出边缘是灰的）；
- 分别在 100% / 125% / 150% 缩放下各看一次，别只在 100% 下验收。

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

#### 重点文字高亮（渐变下半划线）

导语 / 标题下的重点句，用一道渐变当"荧光笔"划过文字下半截——比整块底色轻，比纯加粗更有分量。做法是给 `background` 设一个**硬切渐变**：上 `62%` 全透明，下 `38%` 才是高亮色，边界干净不糊。

```html
<header class="hero reveal is-visible is-settled">
  <span class="eyebrow">Zxcvbn 4.4.2 / 模式匹配</span>
  <h1>密码强度检测器</h1>
  <p class="lede">
    它不数你用了几个字符种类。它模拟一个有字典、懂键盘、见过一万条泄露密码的攻击者，
    <b>然后估算这个人要猜多少次才能撞上你</b>。
  </p>
  <div class="hero__meta">
    <span class="tag tag--ok">纯前端 · 密码不离开浏览器</span>
    <span class="tag tag--outline">本地词表 · 零网络请求</span>
    <span class="tag tag--outline">8 组政策 · 6 组长度实验</span>
  </div>
</header>
```

```css
.lede b {
  color: var(--color-text-primary);
  font-weight: 700;
  /* 62% 处硬切：上半透明、下半高亮，避免渐变过渡的模糊带 */
  background: linear-gradient(180deg, transparent 62%, var(--color-warning) 62%);
  padding: 0 2px;
}
```

> **高亮色二选一**：默认用 `--color-warning`（暖黄，最像荧光笔，通常使用这个）；想跟主题色走时换成 `--color-primary-light`，只改渐变里那一个变量即可。高亮位置由两个 `62%` 控制——想划得更靠上就调小这个值（如 `55%`），想只擦到字脚就调大（如 `70%`）。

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
| 整页翻页       | `translate3d(0, -N×页高, 0)`（**整数 px**，不用 `-100%`） | 780ms  | `cubic-bezier(.65,.05,.36,1)` |
| 入场揭示       | `translateY(22px) → 0` + fade      | 620ms  | `cubic-bezier(.22,.61,.36,1)` |
| 详情入场       | `translateY(16px) scale(.985) → 1` | 420ms  | `cubic-bezier(.22,.61,.36,1)` |
| 列表项错峰入场 | `translate 0 14px → 0`             | 420ms  | 同上，延迟 `i * 55ms`         |
| 弹窗进场       | `scale(.95) translateY(10px) → 1`  | 300ms  | `cubic-bezier(.22,.61,.36,1)` |
| 面板滑入       | `translateX(100%+24px) → 0`        | 380ms  | `cubic-bezier(.22,.61,.36,1)` |
| Toast 显示     | `translate(-50%,-10px) → 0`        | 250ms  | `cubic-bezier(.22,.61,.36,1)` |
| Tooltip 显示   | `translateY(6px) → 0`              | 250ms  | `cubic-bezier(.22,.61,.36,1)` |
| 骨架屏闪烁     | `background-position` 移动         | 1400ms | `ease` 无限循环               |
| 主题切换       | `blur(20px) scale(1.015) → blur(0) scale(1)` + fade | 550ms | `cubic-bezier(.65,.05,.36,1)` |
| 主题图标切换   | `rotate(±90deg) scale(.6) → 0deg scale(1)` + fade | 300–500ms | `cubic-bezier(.22,.61,.36,1)` |
| 头像悬停       | `rotate(360deg)`                   | 900ms  | `cubic-bezier(.22,.61,.36,1)` |
| 呼吸光环       | `scale(.86) → 1.16` + opacity      | 1500ms | `ease-in-out` 无限循环        |
| 状态点脉冲     | `box-shadow` 由 0 扩散至 8px 后消散 | 2000ms | `ease-in-out` 无限循环        |
| 网格卡片入场   | `translate 0 14px → 0` + fade      | 500ms  | 同上，延迟 `calc(var(--i) * 45ms)` |

### 6.3 动效原则

1. **只用 GPU 加速属性**：`transform`、`opacity`
2. **避免 `transform` 冲突**：列表项入场用独立的 `translate` 属性而非 `transform`，否则会覆盖 `is-active` 的位移
3. **动画期间锁定输入**：翻页、弹窗、状态切换均有锁
4. **动效降级**：`@media (prefers-reduced-motion: reduce)` 下时长归零、`.reveal` 直接可见、骨架屏停动
5. **换肤走整页快照**：主题切换用 View Transitions（6.4）或单层遮罩，禁止给全局元素批量加 `transition`；局部图片压暗也不要单独过渡
6. **合成层只在动时借，静止必还**：`will-change: transform` 只挂在动画期间（`.is-sliding` / `.is-animating`），结束就摘；`animation-fill-mode` 在结束态 = 默认态时用 `backwards` 不用 `both`；整页位移一律用**整数像素**。否则静止页面停在半像素的位图上，小字发虚（完整案例与修法见 5.1「文字发虚的四个坑」）
7. **字号 / 行高尽量落在整像素**：`13.5px × 1.78 = 24.03px` 这类小数行高会让每行基线错位半像素，正文越读越虚；行高直接写 `24px`

### 6.4 主题切换过渡（模糊溶解）

**这是一条必须实现的功能，不是"锦上添花"。** 换肤如果"啪"一下就完成，前面所有精致都白搭——用户看到的是一个廉价的后台开关，而不是一套有性格的界面。

本系统采用**三层保险**：

| 层 | 作用 | 技术 | 失败时 |
| --- | --- | --- | --- |
| ① 预置脚本 | 首帧就定主题，防闪白 | `<head>` 内同步脚本 | 刷新时白闪一下 |
| ② 主方案 | 新主题从模糊中浮出 | View Transitions API | 走兜底 |
| ③ 兜底层 | 旧底色盖住 → 淡出 | `div` + `opacity` 过渡 | 硬切（可接受） |

**统一参数（改一处即可全站生效）**：

| 参数 | 值 |
| --- | --- |
| 总时长 | `550ms` |
| 缓动 | `cubic-bezier(.65, .05, .36, 1)`（= `--ease-in-out` / `--page-ease`） |
| 起始模糊 | `blur(20px)` |
| 起始缩放 | `scale(1.015)`（略放大，防模糊边缘透出旧内容） |
| 兜底遮罩淡出 | `450ms`，`550ms` 后移除节点 |

#### ① 预置脚本：防闪白（必须在样式之前）

```html
<script>
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved
      ? saved === 'dark'
      : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
</script>
```

这段必须放在 `<head>` 里、**所有 `<style>` 和 `<link rel="stylesheet">` 之前**。晚一行，首帧就是浅色，深色用户每次刷新都被闪一下。

#### ② 主方案：View Transitions 模糊溶解

```css
/* 旧快照不参与动画，否则新旧两层同时动 = 重影 */
::view-transition-old(root) {
  animation: none;
  mix-blend-mode: normal;
}

/* 新快照：从模糊 + 微放大中浮出 */
::view-transition-new(root) {
  animation: theme-blur-dissolve .55s cubic-bezier(.65, .05, .36, 1) both;
  background-color: var(--color-bg-light, #fff);   /* 关键：给快照一个不透明底 */
}

@keyframes theme-blur-dissolve {
  from {
    opacity: 0;
    filter: blur(20px);
    transform: scale(1.015);   /* 稍微放大，防止模糊边缘透出旧内容 */
  }
  to {
    opacity: 1;
    filter: blur(0);
    transform: scale(1);
  }
}

/* 尊重系统「减少动态效果」：直接切，不留残影 */
@media (prefers-reduced-motion: reduce) {
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation: none !important;
  }
}
```

> `background-color` 那一行是这段代码里最容易漏、也最要命的一行。不给新快照底色，`blur(20px)` 的边缘会半透明地透出旧主题，看起来像"脏玻璃"而不是"溶解"。

#### ③ 兜底层：老浏览器 / 不支持 View Transitions

```css
.theme-dissolve {
  position: fixed;
  inset: 0;
  z-index: 999998;              /* 必须高于弹窗(1000) / Toast(99999) */
  pointer-events: none;
  opacity: 1;
  transition: opacity .45s cubic-bezier(.65, .05, .36, 1);
}
```

```js
(function () {
  'use strict';

  var root = document.documentElement;
  var btn = document.getElementById('btn-theme');
  var meta = document.querySelector('meta[name="theme-color"]');
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var switching = false;                 // 连点锁

  function isDark() {
    return root.getAttribute('data-theme') === 'dark';
  }

  function sync() {
    var dark = isDark();
    if (btn) {
      var label = dark ? '切换到浅色模式' : '切换到深色模式';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
    if (meta) meta.setAttribute('content', dark ? '#12161F' : '#21a5e3');
  }

  function apply(theme, persist) {
    root.setAttribute('data-theme', theme);
    if (persist) {
      try { localStorage.setItem('theme', theme); } catch (e) {}
    }
    sync();
  }

  function prefersReducedMotion() {
    return window.matchMedia &&
           window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  sync();

  if (btn) {
    btn.addEventListener('click', function () {
      if (switching) return;                    // 动画期间不响应第二次点击
      var theme = isDark() ? 'light' : 'dark';

      /* ① 尊重系统设置：直接切 */
      if (prefersReducedMotion()) {
        apply(theme, true);
        return;
      }

      /* ② 主方案：新主题从模糊中淡入，覆盖旧主题 */
      if (typeof document.startViewTransition === 'function') {
        switching = true;
        var vt = document.startViewTransition(function () {
          apply(theme, true);
        });
        if (vt && vt.finished) {
          vt.finished.finally(function () { switching = false; });
        } else {
          switching = false;
        }
        return;
      }

      /* ③ 兜底：旧底色覆盖 → 淡出 → 露出新主题 */
      var overlay = document.createElement('div');
      overlay.className = 'theme-dissolve';
      /* 取切换前的 body 底色，不能写死 #fff：深→浅时写死白会闪一下 */
      overlay.style.background = getComputedStyle(document.body).backgroundColor;
      document.body.appendChild(overlay);

      void overlay.offsetWidth;                 // 强制回流，确保起始态生效

      apply(theme, true);                       // 有遮罩挡着，瞬切看不见

      requestAnimationFrame(function () {
        overlay.style.opacity = '0';
      });

      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 550);
    });
  }

  /* 用户没手动选过时，跟随系统偏好变化 */
  if (mq && mq.addEventListener) {
    mq.addEventListener('change', function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (saved) return;                        // 手动选过就停止跟随
      apply(e.matches ? 'dark' : 'light', false);
    });
  }
})();
```

#### 6.4.1 六个必踩的坑（按出现频率排序）

| # | 坑 | 现象 | 修法 |
| --- | --- | --- | --- |
| 1 | 新快照没给 `background-color` | 模糊边缘透出旧主题，像脏玻璃 | `::view-transition-new(root)` 加 `background-color: var(--color-bg-light)` |
| 2 | 旧快照还在跑默认淡出 | 新旧两层同时动，文字重影 | `::view-transition-old(root) { animation: none; }` |
| 3 | 兜底层 z-index 不够 | 弹窗 / Toast 压在遮罩上面，切换时"半屏变、半屏不变" | 遮罩 `z-index: 999998`，高于所有内容层 |
| 4 | 遮罩颜色写死 `#fff` | 深 → 浅切换时先闪一下白 | 取 `getComputedStyle(document.body).backgroundColor`；若 `body` 背景透明，改取 `document.documentElement` |
| 5 | 没强制回流 | `transition` 不触发，遮罩直接消失 | `void overlay.offsetWidth` |
| 6 | 没做连点锁 | 快速点两下，两次快照叠加，画面卡住 | `switching` 标志 + `vt.finished` 解锁 |

#### 6.4.2 明确不要做的三件事

1. **不要用全局 `transition` 模拟换肤**：
   ```css
   /* 反例，别写 */
   * { transition: background-color .3s, color .3s, border-color .3s; }
   ```
   几百个元素同时过渡，必然掉帧；而且图片、阴影、滤镜不同步，切换过程像"半身不遂"。
2. **不要给 `filter` / `backdrop-filter` 元素单独加过渡**：整页快照已经统一处理了，局部再动一次只会拖后腿。
3. **不要在切换过程中改变布局**：View Transition 的快照是位图，一旦切换时触发了重排（比如字体变化、滚动条出现），新旧快照会对不齐，产生"错位"。

#### 6.4.3 验收清单

- [ ] 浅 → 深、深 → 浅各连点 10 次：无白闪、无黑闪、无残影、无卡死
- [ ] 首屏刷新（深色偏好）：第一帧就是深色，没有浅色一闪
- [ ] 开启系统"减少动态效果"：瞬间切换，不播放模糊动画
- [ ] Safari / Firefox：走兜底层，遮罩颜色正确、淡出平滑
- [ ] 切换时 `theme-color` meta 同步更新（移动端地址栏不变色割裂）
- [ ] 深色下头像、缩略图、封面都已被压暗（配合 2.8.2 / 4.19）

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
| 内联 SVG 被读屏重复播报 | 图标本身 `aria-hidden="true" focusable="false"`，语义交给父级按钮的 `aria-label` |
| 主题切换动画引发不适 | 尊重 `prefers-reduced-motion`，直接切换，不播放模糊 / 缩放 |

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

### 9.7 深色模式落地六步

不要试图一次性把全站翻完，按这个顺序做，每步都能独立验证：

1. **建变量层**：在 `:root[data-theme="dark"]` 里覆盖全部颜色 / 阴影令牌（见 2.8）
2. **清硬编码**：全局搜 `#fff`、`#333`、`#000`、`rgba(18,138,250`，逐个换成变量或深色专用覆盖
3. **补特例**：Logo 反色、头像 / 图片遮罩（`brightness(.78) saturate(.88)`）、缩略图压暗、主按钮换 `--color-primary-surface`、玻璃底换暗色（见 2.8 清单表 / 2.8.2 / 4.19）
4. **调层级**：暗色下三级背景（页面 < 卡片 < 次级块）的明度差要拉开，否则卡片"糊"在背景里
5. **接动画**：按 6.4 接上预置脚本 + View Transition + 兜底遮罩，切浅切深各验一遍
6. **回归**：切深色把每个页面过一遍，专挑"发光 / 纯白 / 纯黑文字 / 看不见的图标"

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
- [ ] 图标统一 `viewBox="0 0 24 24"`，线宽 2（小尺寸按 3.10 表格补偿）
- [ ] 所有图标 `stroke / fill = currentColor`，无硬编码色值
- [ ] 元素间距遵循 8px 基准网格
- [ ] 半透明主色叠加用于底色，而非实色浅蓝

### 交互检查

- [ ] 所有可点击元素有悬停 / 按下状态反馈
- [ ] 按钮点击有缩放反馈
- [ ] 页面切换有平滑过渡
- [ ] 主题切换有 550ms 模糊溶解，浅→深、深→浅都无闪白 / 无残影
- [ ] 主题按钮的日 / 月图标成对，尺寸与线宽一致，切换不抖动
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
- [ ] `will-change: transform` 只在动画期间存在（`.is-sliding` / `.is-animating`），静止时 computed 为 `auto`
- [ ] 整页分页用整数像素位移（`-N × offsetHeight`），静止时 transform 的 y 是整数；`resize` 后重新对齐
- [ ] 入场动画结束态 = 默认态时用 `animation-fill-mode: backwards`，不用 `both` / `forwards` 留图层
- [ ] 正文行高取整（不出现 `24.03px` 这类小数行高），125% / 150% 缩放下看过小字不发虚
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
- [ ] 大面积主色已换 `--color-primary-surface`（`#2277A5`），没有直接铺 `#4FB8F0`
- [ ] 深色下没有任何组件引用 `--color-primary`（链接走 `--color-text-link`，强调字走 `--color-text-emphasis`，见 2.8.3）
- [ ] 渐变大标题起笔色已压到 `#3992C4` 一类，不在暗底发光
- [ ] 头像图片已加 `filter: brightness(.78) saturate(.88)`（`.sidebar-avatar img` 必须有）
- [ ] 缩略图 / 封面 / 立绘已叠 `rgba(0,0,0,.42–.65)` 遮罩，且 `pointer-events: none`
- [ ] 彩色缩略图已叠暗色遮罩
- [ ] 网格 / 斜纹纹理透明度已降低
- [ ] 玻璃面板换成暗色半透明底并提高不透明度
- [ ] 单色 Logo / 图标在暗底可见（反色或换色）
- [ ] 三级背景明度差足够，卡片不"糊"在背景上
- [ ] `theme-color` meta 随主题同步
- [ ] 原生控件已暗色（`color-scheme: dark`）
- [ ] `::view-transition-new(root)` 有不透明背景色，模糊边缘不透旧主题
- [ ] 兜底层 `.theme-dissolve` 的 `z-index` 高于弹窗与 Toast
- [ ] 主题图标为内联 SVG 对，`currentColor` + `aria-hidden`，按钮带 `aria-label` / `aria-pressed`

---

## 十一、附录

### 11.1 快速上手

1. **复制令牌**：将第二章的 `:root` 变量粘贴到项目
2. **按需换肤**：替换主色四值（`primary / hover / active / light`）即可
3. **加背景氛围层**：抄 2.9 的 `body::before / ::after`，这一步 30 秒，但氛围感提升最明显
4. **加深色模式**：抄 2.8 的 `:root[data-theme="dark"]` 覆盖块 + `head` 里的防闪白预置脚本，再对照 2.8 的适配清单清一遍硬编码色
5. **压暗大面积 + 加遮罩**：主按钮 / 色块换 `--color-primary-surface`，头像加 `brightness(.78) saturate(.88)`，封面缩略图加遮罩（2.8.1 / 2.8.2 / 4.19）
6. **做主题切换动画**：抄 6.4 的三层保险——预置脚本 + View Transitions 模糊溶解 + 兜底遮罩，别忘了 `::view-transition-new(root)` 的背景色
7. **接入 SVG 图标**：用 3.10 的模板和图标清单，主题按钮照 4.10 放"太阳 / 月亮"一对内联 SVG
8. **引入基础组件**：从第三章挑需要的组件，直接复制样式
9. **组合布局**：从第五章选择布局模式（整页分页 / 侧栏 / Master-Detail / 自适应网格）
10. **加入动效**：从第六章挑动效，配合 `IntersectionObserver` 驱动
11. **收尾三件套**：自定义光标（4.14）、滚动条（4.13）、玻璃拟态降级（9.6）

### 11.2 参考资源

- 《蔚蓝档案》游戏内 UI（原始视觉灵感来源）
- 本项目（`index.html` / `ttwe77.html` / `links.html` / `status/index.html` / `blog/*.html`）的实际工程实现——本文档中的令牌值、组件结构与动效参数均可在上述文件中找到对应代码

**index.html 对照表（V2.2 新增内容的出处）**：

| 文档章节 | index.html 中的对应实现 |
| --- | --- |
| 2.8 深色令牌 / 2.8.1 亮度红线 | `:root[data-theme="dark"] { … }`；`.btn--primary` 深色压到 `#2277a5`；`.masthead__title` 深色渐变 `#3992c4 → #64b2dc` |
| 2.8.2 头像压暗 | `:root[data-theme="dark"] .sidebar-avatar img { filter: brightness(.78) saturate(.88); }` |
| 2.8.2 缩略图遮罩 | `:root[data-theme="dark"] .work__thumb { background: linear-gradient(rgba(0,0,0,.4), rgba(0,0,0,.65)), … }` |
| 3.10 SVG 图标 | 顶栏 `#btn-theme` / `#btn-music` / `#btn-menu`、菜单项、资源栏 "+" 的内联 `<svg>` |
| 4.10 主题切换按钮 | `#btn-theme` + `.icon-btn__sun` / `.icon-btn__moon`，`aria-label` / `aria-pressed` 由脚本同步 |
| 4.19 媒体遮罩 | `.sidebar-avatar img`、`.work__thumb`、`.brand__mark img` 的深色覆盖 |
| 6.4 主题切换动画 | `<head>` 预置脚本、`::view-transition-old/new(root)`、`.theme-dissolve`、`#btn-theme` 点击逻辑 |

### 11.3 文档与代码的同步约定

- 本文档只收录**可复用的通用模式**，项目特有的业务文案、具体内容、私有资源不写入
- 组件命名统一用 BEM（`block__element--modifier`），与文档保持一致，便于对照
- **若实现与文档冲突，以代码为准，并回写文档**——文档落后于代码是常态，但"知道它落后"比"假装它准确"重要得多

---

*本设计系统为通用参考，所有组件与令牌均可按项目需要替换。若实现与文档冲突，以代码为准，并回写文档。*