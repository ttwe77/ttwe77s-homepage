#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
第二步：把 Markdown 渲染成与 parts/ 模板一致的博客页面。

用法：
    python md2page.py post.md -p parts -o out.html

Markdown 约定（front matter 用 --- 包起来）：
    ---
    title: CSS 变量：从设计令牌到主题切换
    description: 一句话摘要，支持 `行内代码` 和 **加粗**
    eyebrow: Front-end · Design System
    date: 2026-03-18
    category: 前端
    readtime: 8
    author: 77
    tags: CSS, 设计系统, 主题切换, 重构
    license: CC BY-NC 4.0
    license_url: https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans
    updated: 2026-03-18
    ---

正文里额外支持：
    ```css / ```js / ```html   围栏代码块（自带语法着色 + 复制按钮）
    :::callout ... :::         黄色提示框
    [[文字|标题|详细说明]]      hover 提示气泡
"""

from __future__ import annotations
import string 
import argparse
import html as html_mod
import re
import sys
from pathlib import Path
from urllib.parse import urlparse
from pygments import highlight as pyg_highlight
from pygments.lexers import get_lexer_by_name
from pygments.formatters import HtmlFormatter
from pygments.util import ClassNotFound

# ==========================================================================
# 转义工具
# ==========================================================================

def esc(s) -> str:
    """正文用转义：不碰引号，方便后续正则再处理。"""
    return html_mod.escape(str(s), quote=False)


def esc_attr(s) -> str:
    """属性值用转义。"""
    return html_mod.escape(str(s), quote=True)


def read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def replace_between(html: str, start: str, end: str, new: str) -> str:
    """把 html 中 start…end 之间的内容换成 new（保留两端的标记）。"""
    i = html.find(start)
    if i < 0:
        return html
    j = html.find(end, i + len(start))
    if j < 0:
        return html
    return html[: i + len(start)] + new + html[j:]


# --------------------------------------------------------------------------
# 语法着色（Pygments）
# --------------------------------------------------------------------------

# 语言别名 → Pygments 词法分析器名
LANG_ALIAS = {
    "js": "javascript",
    "javascript": "javascript",
    "mjs": "javascript",
    "cjs": "javascript",
    "ts": "typescript",
    "tsx": "tsx",
    "jsx": "jsx",
    "py": "python",
    "python3": "python",
    "sh": "bash",
    "shell": "bash",
    "zsh": "bash",
    "console": "bash",
    "html": "html",
    "xml": "xml",
    "svg": "xml",
    "vue": "html",
    "css": "css",
    "scss": "scss",
    "less": "less",
    "json": "json",
    "yaml": "yaml",
    "yml": "yaml",
    "toml": "toml",
    "ini": "ini",
    "sql": "sql",
    "md": "markdown",
    "markdown": "markdown",
    "diff": "diff",
    "patch": "diff",
    "go": "go",
    "rust": "rust",
    "rs": "rust",
    "java": "java",
    "c": "c",
    "cpp": "cpp",
    "c++": "cpp",
    "php": "php",
    "rb": "ruby",
    "ruby": "ruby",
    "text": "text",
    "txt": "text",
    "": "text",
}

# 顶栏显示用标签（Pygments 名字不理想时覆盖）
LANG_LABEL = {"js": "javascript", "sh": "bash", "": "text"}

# nowrap=True：只吐 <span class="k"> 这种行内标记，
# 外层的 <pre><code> 我们在 render_code_block 里自己拼
_PYG_FORMATTER = HtmlFormatter(nowrap=True)


def highlight_code(code: str, lang: str) -> str:
    """用 Pygments 着色，返回可以直接塞进 <pre><code> 的 HTML 片段。

    注意：Pygments 会自己转义 & < >，这里 **不能再调 esc()**，
    否则会二次转义成 &amp;lt;。
    """
    raw = (lang or "").strip().lower()
    name = LANG_ALIAS.get(raw, raw or "text")
    try:
        lexer = get_lexer_by_name(name, stripnl=False, stripall=False)
    except ClassNotFound:
        lexer = get_lexer_by_name("text")
    return pyg_highlight(code, lexer, _PYG_FORMATTER)


# ==========================================================================
# 行内渲染
# ==========================================================================

def hint_html(text: str, title: str, content: str) -> str:
    return (
        f'<span class="hover-hint">{esc(text)}\n'
        f'    <span class="hover-hint__tooltip">\n'
        f'        <span class="hint-title">{esc(title)}</span>\n'
        f'        {esc(content)}\n'
        f'    </span>\n'
        f'</span>'
    )


def _link_repl(m: re.Match) -> str:
    label = m.group(1)
    url = m.group(2).replace('"', "%22")
    title = m.group(3) or ""

    attrs = ""
    if re.match(r"^https?://", url):
        attrs = ' target="_blank" rel="noopener noreferrer"'

    # 注意：此时文本已经过 esc()，title 里的 " 已被正则排除，不需要再转义
    title_attr = f' title="{title}"' if title else ""
    return f'<a href="{url}"{title_attr}{attrs}>{label}</a>'


# 新增与更新的正则
INLINE_CODE_RE = re.compile(r"`([^`]+)`")
HINT_RE = re.compile(r"\[\[([^|\]]+)\|([^|\]]+)\|([^\]]+)\]\]")
INLINE_CODE_RE = re.compile(r"`([^`]+)`")
INLINE_MATH_RE = re.compile(r"(?<!\$)\$(?!\s)([^\$\n]+?)(?<!\s)\$(?!\$)")

# 通用片段：![alt](url "title")
_IMG_SRC = r'!\[([^\]]*)\]\(\s*([^\s)]+)(?:\s+["\']([^"\']*)["\'])?\s*\)'

# 链接形式的图片：[![alt](img "t1")](href "t2")
#   分组：1=alt  2=img_url  3=img_title  4=href  5=href_title
LINKED_IMAGE_RE = re.compile(
    r'\['
    + _IMG_SRC
    + r'\]'
    r'\(\s*([^\s)]+)(?:\s+["\']([^"\']*)["\'])?\s*\)'
)

# 独立图片：分组 1=alt  2=url  3=title
IMAGE_RE = re.compile(_IMG_SRC)

# 普通链接：分组 1=label  2=url  3=title
LINK_RE = re.compile(
    r'\[([^\]]+)\]\(\s*([^\s)]+)(?:\s+["\']([^"\']*)["\'])?\s*\)'
)


def _img_html(alt: str, url: str, title: str = "") -> str:
    parts = [f'src="{esc_attr(url)}"', f'alt="{esc_attr(alt)}"']
    if title:
        parts.append(f'title="{esc_attr(title)}"')
    parts.append('loading="lazy"')
    return "<img " + " ".join(parts) + ">"


def _image_repl(m: re.Match) -> str:
    return _img_html(m.group(1), m.group(2), m.group(3) or "")


def _linked_image_repl(m: re.Match) -> str:
    img = _img_html(m.group(1), m.group(2), m.group(3) or "")
    href = m.group(4)
    title = m.group(5) or ""

    attrs = ""
    if re.match(r"^https?://", href):
        attrs = ' target="_blank" rel="noopener noreferrer"'

    title_attr = f' title="{esc_attr(title)}"' if title else ""
    return (
        f'<a class="img-link" href="{esc_attr(href)}"'
        f'{title_attr}{attrs}>{img}</a>'
    )

# 粗体、斜体、粗斜体
BOLD_ITALIC_RE = re.compile(r"\*\*\*(.+?)\*\*\*|___(.+?)___")
BOLD_STAR_RE = re.compile(r"\*\*(.+?)\*\*")
BOLD_UNDER_RE = re.compile(r"__(.+?)__")
EM_STAR_RE = re.compile(r"(?<![\*\w])\*([^*\n]+)\*(?!\*)")
EM_UNDER_RE = re.compile(r"(?<![\w_])_([^_\n]+)_(?![\w_])")

# 删除线、高亮、上下标
DEL_RE = re.compile(r"~~(.+?)~~")
MARK_RE = re.compile(r"==([^=\n]+)==")
SUB_RE = re.compile(r"(?<!~)~([^~\n\[\]]+)~(?!~)")
SUP_RE = re.compile(r"\^([^\^\n\[\]]+)\^")

FOOTNOTE_DEF_RE = re.compile(r"^\[\^([^\]]+)\]:\s*(.*)$")
FOOTNOTE_REF_RE = re.compile(r"\[\^([^\]]+)\]")

_footnote_defs: dict[str, str] = {}
_footnote_order: list[str] = []

# HTML 标签与实体保护
HTML_TAG_RE = re.compile(
    r"<(/?)(u|ins|del|mark|sub|sup|small|abbr|cite|kbd|div|p|details|summary|span|"
    r"a|img|table|thead|tbody|tr|th|td|ul|ol|li|blockquote|pre|code|h[1-6]|"
    r"section|article|aside|header|footer|nav|figure|figcaption|iframe|video|"
    r"audio|canvas|progress|meter|svg|path|circle|rect|line|polyline|polygon|g|defs|use|symbol|text|tspan)\b([^>]*?)>",
    re.I
)
HTML_ENTITY_RE = re.compile(r"&[a-zA-Z0-9#]+;")

# HTML 块边界扫描用：把一行里的标签切成 (是否闭合, 标签名, 属性, 是否自闭合)。
# 属性段允许出现引号包住的 ">"，否则 `<text data-x="a>b">` 会被切断。
HTML_TAG_TOKEN_RE = re.compile(
    r"<(/?)([a-zA-Z][a-zA-Z0-9:_-]*)"
    r"((?:\"[^\"]*\"|'[^']*'|[^>\"'])*?)"
    r"(/?)>",
    re.S,
)
# 这些标签天生没有闭合标签，不能入栈
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}

def scan_html_tags(line: str, stack: list[str]) -> None:
    """把一行里的标签压栈/出栈，stack 为空即表示块级 HTML 结束。

    旧实现用「开标签数 - 闭标签数 - 自闭合数」，但开标签正则本来就不统计
    自闭合标签，减一次等于倒扣一个深度——`<path/>` 这种一出现就会把外层
    `<svg>` 提前判结束（正文里那张路线图就是这么被腰斩的）。
    """
    clean = re.sub(r"<!--.*?-->", "", line, flags=re.S)
    for m in HTML_TAG_TOKEN_RE.finditer(clean):
        closing, name, _attrs, self_closing = (
            m.group(1), m.group(2).lower(), m.group(3), m.group(4)
        )
        if closing:
            if name in stack:
                while stack and stack.pop() != name:
                    pass
        elif self_closing or name in VOID_TAGS:
            continue
        else:
            stack.append(name)

# Emoji 扩展
EMOJI_MAP = {
    "smile": "😄", "rocket": "🚀", "+1": "👍", 
    "heart": "❤️", "fire": "🔥", "tada": "🎉"
}
EMOJI_RE = re.compile(r":([a-zA-Z0-9_+-]+):")

# 自动链接：<https://...> / <mailto:...> / <email@example.com>
AUTOLINK_RE = re.compile(
    r"<("
    r"(?:https?|ftp)://[^<>\s]+"
    r"|mailto:[^<>\s]+"
    r"|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
    r")>",
    re.I,
)

_EMAIL_ONLY_RE = re.compile(
    r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
)


def _autolink_repl(m: re.Match) -> str:
    """把 <url> / <mailto:...> / <email> 变成 <a>。"""
    target = m.group(1)

    # mailto: 前缀：href 保留 mailto:，展示去掉前缀
    if target.lower().startswith("mailto:"):
        addr = target[7:]
        return (
            f'<a href="mailto:{esc_attr(addr)}">{esc(addr)}</a>'
        )

    # 纯邮箱：自动补 mailto:
    if _EMAIL_ONLY_RE.match(target):
        return f'<a href="mailto:{esc_attr(target)}">{esc(target)}</a>'

    # 普通 URL
    return (
        f'<a href="{esc_attr(target)}" target="_blank" '
        f'rel="noopener noreferrer">{esc(target)}</a>'
    )

# 反斜杠转义：\* \_ \# \[ \] \( \) \{ \} \. \! \| \+ \- \> \` \\ 等
# 只针对 ASCII 标点，和 CommonMark 保持一致
BACKSLASH_ESCAPE_RE = re.compile(
    r"\\([" + re.escape(string.punctuation) + r"])"
)

_IFRAME_RE = re.compile(r"<iframe\b([^>]*?)/?>", re.I)
_IFRAME_TITLE_RE = re.compile(r'\btitle\s*=', re.I)
_IFRAME_LOADING_RE = re.compile(r'\bloading\s*=', re.I)
_IFRAME_SRC_RE = re.compile(r'\bsrc\s*=\s*["\']([^"\']*)["\']', re.I)


def add_iframe_attrs(html: str) -> str:
    """给 iframe 补 title 和 loading="lazy"（幂等，已有则不动）。"""
    def repl(m: re.Match) -> str:
        attrs = m.group(1)
        add: list[str] = []

        # 1) title
        if not _IFRAME_TITLE_RE.search(attrs):
            label = "嵌入内容"
            src_m = _IFRAME_SRC_RE.search(attrs)
            if src_m:
                try:
                    host = urlparse(src_m.group(1)).hostname
                    if host:
                        label = f"来自 {host} 的嵌入内容"
                except Exception:
                    pass
            add.append(f'title="{esc_attr(label)}"')

        # 2) 懒加载
        if not _IFRAME_LOADING_RE.search(attrs):
            add.append('loading="lazy"')

        if not add:
            return m.group(0)

        close = "/>" if m.group(0).rstrip().endswith("/>") else ">"
        base = attrs.strip()
        merged = " ".join(([base] if base else []) + add)
        return f"<iframe {merged}{close}"

    return _IFRAME_RE.sub(repl, html)

def render_inline(text) -> str:
    if text is None:
        return ""
    text = str(text)

    stash: list[str] = []

    def put(fragment: str) -> str:
        # 若 fragment 内部已包含先前的占位符引用，先就地展开，
        # 避免在最终还原时被 re.sub 的“不重扫替换结果”特性漏掉。
        fragment = re.sub(
            r"\x00(\d+)\x00",
            lambda m: stash[int(m.group(1))],
            fragment,
        )
        stash.append(fragment)
        return f"\x00{len(stash) - 1}\x00"

    # 0) 反斜杠转义 —— 必须最先执行
    #    \*abc\*   →  字面 *abc*
    #    \`abc\`   →  字面 `abc`
    #    \# \[ \| \! \. \> \+ \- 同理
    text = BACKSLASH_ESCAPE_RE.sub(
        lambda m: put(esc(m.group(1))), text
    )

    # 1) 保护 HTML 实体 (必须在转义前)
    text = HTML_ENTITY_RE.sub(lambda m: put(m.group(0)), text)

    # 2) 行内代码（最先，避免其中的符号被后续规则吃掉）
    text = INLINE_CODE_RE.sub(lambda m: put(f"<code>{esc(m.group(1))}</code>"), text)

    # 3) 保护允许的 HTML 标签
    text = HTML_TAG_RE.sub(lambda m: put(m.group(0)), text)

    # 3.5) 行内公式 $...$
    #   放在转义之前，TeX 里的 \frac、\{ 等反斜杠才不会被 HTML 转义处理掉
    text = INLINE_MATH_RE.sub(
        lambda m: put(
            '<span class="math-inline">'
            + r"\(" + esc(m.group(1)) + r"\)"
            + "</span>"
        ),
        text,
    )

    # 4) 行内换行标签 <br> / <br/> / <br />
    text = re.sub(r"<br\s*/?>", lambda m: put("<br>"), text, flags=re.I)

    # 5) hover 提示
    text = HINT_RE.sub(
        lambda m: put(hint_html(m.group(1), m.group(2), m.group(3))), text
    )

    # 5.5) 自动链接（在转义之前处理，否则 <> 会被转成 &lt;/&gt;）
    text = AUTOLINK_RE.sub(lambda m: put(_autolink_repl(m)), text)

    # 5.6) 链接形式的图片：必须先于独立图片，也先于普通链接
    text = LINKED_IMAGE_RE.sub(
        lambda m: put(_linked_image_repl(m)), text
    )

    # 5.7) 独立图片（此时它不可能再被 LINK_RE 误吞）
    text = IMAGE_RE.sub(lambda m: put(_image_repl(m)), text)

    # 5.8) 脚注引用
    def _fn_ref(m: re.Match) -> str:
        fid = m.group(1)
        if fid not in _footnote_defs:
            return m.group(0)          # 未定义 → 原样，交给 esc 处理
        if fid not in _footnote_order:
            _footnote_order.append(fid)
        n = _footnote_order.index(fid) + 1
        return put(
            f'<sup class="footnote-ref">'
            f'<a href="#fn-{esc_attr(fid)}" '
            f'id="fnref-{esc_attr(fid)}">{n}</a>'
            f'</sup>'
        )

    text = FOOTNOTE_REF_RE.sub(_fn_ref, text)

    # 6) 转义剩下的纯文本
    text = esc(text)

    # 7) 强调（粗斜体 -> 粗体 -> 斜体，顺序不能乱）
    text = BOLD_ITALIC_RE.sub(
        lambda m: f"<strong><em>{m.group(1) or m.group(2)}</em></strong>", text
    )
    text = BOLD_STAR_RE.sub(r"<strong>\1</strong>", text)
    text = BOLD_UNDER_RE.sub(r"<strong>\1</strong>", text)
    text = EM_STAR_RE.sub(r"<em>\1</em>", text)
    text = EM_UNDER_RE.sub(r"<em>\1</em>", text)

    # 8) 其他扩展语法
    text = DEL_RE.sub(r"<del>\1</del>", text)
    text = MARK_RE.sub(r"<mark>\1</mark>", text)
    text = SUB_RE.sub(r"<sub>\1</sub>", text)
    text = SUP_RE.sub(r"<sup>\1</sup>", text)

    # 9) Emoji 替换
    text = EMOJI_RE.sub(lambda m: EMOJI_MAP.get(m.group(1), m.group(0)), text)

    # 10) 链接
    text = LINK_RE.sub(_link_repl, text)

    # 11) 还原占位
    text = re.sub(r"\x00(\d+)\x00", lambda m: stash[int(m.group(1))], text)

    # 12) 硬换行哨兵 -> <br>
    text = text.replace("\x01", "<br>\n")

    return text


# ==========================================================================
# 块级渲染
# ==========================================================================

# CJK 判定：汉字 / 中文标点 / 全角符号
_CJK_RE = re.compile(
    r"[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]"
)


def _joiner(prev_line: str, next_line: str) -> str:
    """软换行的连接符：两侧都是 CJK 时不插空格，否则插一个。"""
    prev_text = prev_line.rstrip()
    next_text = next_line.lstrip()
    if (
        prev_text and next_text
        and _CJK_RE.match(prev_text[-1])
        and _CJK_RE.match(next_text[0])
    ):
        return ""
    return " "

BLOCK_START_RE = re.compile(
    r"^(?:"
    r"#{1,6}\s"                 # 标题
    r"|```"                      # 围栏
    r"|\$\$"                     # ← 加这一行：块级公式
    r"|:::"                      # callout
    r"|>"                        # 引用
    r"|-{3,}\s*$|\*{3,}\s*$|_{3,}\s*$"   # 分隔线
    r")"
)

HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
FENCE_OPEN_RE = re.compile(r"^```([^\s`]*)\s*$")
TABLE_SEP_RE = re.compile(r"^\s*\|?[\s:|-]+\|[\s:|-]*$")
HR_RE = re.compile(r"^(-{3,}|\*{3,}|_{3,})\s*$")
FENCE_OPEN_RE = re.compile(r"^```([^\s`]*)\s*$")
TABLE_SEP_RE = re.compile(r"^\s*\|?[\s:|-]+\|[\s:|-]*$")
HR_RE = re.compile(r"^(-{3,}|\*{3,}|_{3,})\s*$")
SETEXT_RE = re.compile(r"^\s*(=+|-+)\s*$")
ALERT_RE = re.compile(r"^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)", re.I)
LIST_ITEM_RE = re.compile(r"^([ \t]*)([-*+]|\d+[.)])[ \t]+(.*)$")
TASK_ITEM_RE = re.compile(r"^\[([ xX])\][ \t]+(.*)$")
INDENTED_CODE_RE = re.compile(r"^(?: {4}|\t)")


def _is_block_start(lines: list[str], i: int) -> bool:
    s = lines[i].strip()
    if not s:
        return True
    if BLOCK_START_RE.match(s):
        return True
    if LIST_ITEM_RE.match(lines[i]):
        return True
    return False


# 未被转义的竖线才是单元格分隔符
_CELL_SPLIT_RE = re.compile(r"(?<!\\)\|")


def _split_table_row(row: str) -> list[str]:
    row = row.strip()
    if row.startswith("|"):
        row = row[1:]
    # 行尾的 | 只是装饰性边框；如果是 \| 则要保留
    if row.endswith("|") and not row.endswith("\\|"):
        row = row[:-1]
    cells = _CELL_SPLIT_RE.split(row)
    # 把 \| 还原成字面竖线
    return [c.strip().replace("\\|", "|") for c in cells]

def _parse_align(sep_line: str) -> list[str]:
    """从 :--- / ---: / :---: 解析每列对齐方式。"""
    aligns = []
    for c in _split_table_row(sep_line):
        left, right = c.startswith(":"), c.endswith(":")
        if left and right:
            aligns.append("center")
        elif right:
            aligns.append("right")
        elif left:
            aligns.append("left")
        else:
            aligns.append("")
    return aligns


def _align_attr(aligns: list[str], idx: int) -> str:
    a = aligns[idx] if idx < len(aligns) else ""
    return f' style="text-align:{a}"' if a else ""

def _parse_table(lines: list[str], i: int):
    header = _split_table_row(lines[i])
    aligns = _parse_align(lines[i + 1])
    i += 2  # 跳过表头行与分隔行

    ncol = len(header)
    # 分隔行列数按表头补齐 / 截断，避免错位
    if len(aligns) < ncol:
        aligns += [""] * (ncol - len(aligns))
    else:
        aligns = aligns[:ncol]

    rows = []
    while i < len(lines) and lines[i].strip() and "|" in lines[i]:
        rows.append(_split_table_row(lines[i]))
        i += 1

    thead = (
        "<thead><tr>"
        + "".join(
            f"<th{_align_attr(aligns, k)}>{render_inline(c)}</th>"
            for k, c in enumerate(header)
        )
        + "</tr></thead>"
    )

    body_rows = []
    for r in rows:
        if len(r) < ncol:                 # 单元格不够时补空，避免错列
            r = r + [""] * (ncol - len(r))
        body_rows.append(
            "<tr>"
            + "".join(
                f"<td{_align_attr(aligns, k)}>{render_inline(c)}</td>"
                for k, c in enumerate(r)
            )
            + "</tr>"
        )

    tbody = "<tbody>" + "".join(body_rows) + "</tbody>"
    return f'<div class="table-wrap"><table>{thead}{tbody}</table></div>', i


def _parse_list_item(line: str):
    """解析单行列表项，返回 dict 或 None。"""
    m = LIST_ITEM_RE.match(line)
    if not m:
        return None
    indent = len(m.group(1).replace("\t", "    "))
    marker = m.group(2)
    content = m.group(3)
    ordered = marker[0].isdigit()
    # ★ 关键：提取起始序号，比如 "3." → 3，"12)" → 12
    start = int(marker.rstrip(".)")) if ordered else None
    return {
        "indent": indent,
        "ordered": ordered,
        "content": content,
        "start": start,          # ← 无序列表是 None
    }


def _parse_list(lines: list[str], i: int, base_indent: int | None = None):
    """递归解析列表，支持：嵌套 / 任务列表 / 自定义起始序号。

    返回 (html, next_i)。
    """
    n = len(lines)
    first = _parse_list_item(lines[i])
    if first is None:
        return "", i
    if base_indent is None:
        base_indent = first["indent"]

    ordered = first["ordered"]
    start_num = first["start"]
    items: list[str] = []

    while i < n:
        info = _parse_list_item(lines[i])
        if info is None:
            break
        if info["indent"] < base_indent:
            break
        if info["indent"] > base_indent:
            # 同级突然变深：交给上面内层循环处理，这里不该出现
            break
        if info["ordered"] != ordered:
            break

        # ---- 当前列表项的正文 ----
        text_buf = [info["content"]]
        i += 1
        nested_html: list[str] = []

        # 收集续行 / 嵌套列表
        while i < n:
            line = lines[i]

            # 空行：窥探后面是否还属于本列表
            if not line.strip():
                j = i + 1
                while j < n and not lines[j].strip():
                    j += 1
                if j < n:
                    nxt = _parse_list_item(lines[j])
                    if nxt and nxt["indent"] >= base_indent:
                        i = j
                        continue
                break

            nxt = _parse_list_item(line)
            if nxt is not None:
                if nxt["indent"] > base_indent:
                    # 递归解析子列表
                    sub, i = _parse_list(lines, i)
                    nested_html.append(sub)
                    continue
                break  # 同级/更浅 —— 当前项结束

            # 普通续行：必须比当前项缩进更深
            stripped = line.lstrip()
            cur_indent = len(line) - len(stripped)
            if cur_indent > base_indent:
                text_buf.append(stripped)
                i += 1
            else:
                break

        text = " ".join(text_buf)

        # ---- 任务列表 ----
        task = TASK_ITEM_RE.match(text)
        if task:
            checked = task.group(1).lower() == "x"
            # 用去掉 markdown 标记后的纯文本做无障碍标签
            label_text = re.sub(r"[`*_~\[\]()!]+", "", task.group(2)).strip()
            aria_label = esc_attr(label_text) or "待办事项"
            body = (
                f'<input class="task-checkbox" type="checkbox" disabled'
                f'{" checked" if checked else ""}'
                f' aria-label="{aria_label}"> '
                + render_inline(task.group(2))
            )
            li_class = ' class="task-list-item"'
        else:
            body = render_inline(text)
            li_class = ""

        if nested_html:
            body += "\n" + "\n".join(nested_html)

        items.append(f"<li{li_class}>{body}</li>")

    tag = "ol" if ordered else "ul"
    attrs = ""
    if ordered and start_num and start_num != 1:
        attrs = f' start="{start_num}"'
    return f"<{tag}{attrs}>\n" + "\n".join(items) + f"\n</{tag}>", i


def render_code_block(code: str, lang: str) -> str:
    lang = (lang or "").lower()
    hl = highlight_code(code, lang)
    label = LANG_LABEL.get(lang, lang or "text")

    return (
        '<div class="code-block">\n'
        '    <div class="code-block__bar">\n'
        '        <span class="code-block__dots"><i></i><i></i><i></i></span>\n'
        f'        <span class="code-block__lang">{esc(label)}</span>\n'
        '        <button class="code-block__copy" type="button" data-copy>\n'
        '            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" '
        'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" '
        'stroke-linejoin="round">\n'
        '                <rect x="9" y="9" width="11" height="11" rx="2" />\n'
        '                <path d="M5 15V5a2 2 0 0 1 2-2h10" />\n'
        "            </svg>\n"
        "            复制\n"
        "        </button>\n"
        "    </div>\n"
        f"    <pre><code>{hl}</code></pre>\n"
        '    <button class="code-block__expand" type="button" data-expand aria-expanded="false">\n'
        '        <span class="code-block__expand-text">展开全部</span>\n'
        '        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" '
        'stroke="currentColor" stroke-width="2.4" stroke-linecap="round" '
        'stroke-linejoin="round" aria-hidden="true">\n'
        '            <path d="M6 9l6 6 6-6" />\n'
        '        </svg>\n'
        "    </button>\n"
        "</div>"
    )

# ==========================================================================
# Mermaid 图表
# ==========================================================================

MERMAID_LANGS = {"mermaid", "mmd"}


def render_mermaid(code: str) -> str:
    """把 ```mermaid 代码块渲染成待处理的容器，由前端脚本转成 SVG。

    用 <pre> 包裹是为了保留源码里的换行与缩进，
    esc() 负责把 & < > 转义，mermaid 读取 textContent 时会自动还原。
    """
    return (
        '<div class="mermaid-wrap">\n'
        '<pre class="mermaid">\n'
        + esc(code.strip())
        + "\n</pre>\n"
        "</div>"
    )

# 只有页面里真的出现公式时才注入这段脚本
MATH_SCRIPT = r"""<script>
window.MathJax = {
    tex: {
        inlineMath: [['\\(', '\\)']],
        displayMath: [['\\[', '\\]']]
    },
    svg: { fontCache: 'global' },
    options: {
        skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
    }
};
</script>
<script id="MathJax-script" async
    src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js"></script>"""

# 主题初始化脚本：必须在 <head> 中尽早执行，避免刷新时闪白。
# parts/head.html 里通常已带有它；这里留一份兜底，模板缺失时也能生效。
THEME_INIT_SCRIPT = """<script id="theme-init">
    (function () {
        try {
            var saved = localStorage.getItem('theme');
            var dark = saved
                ? saved === 'dark'
                : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        } catch (e) {
            document.documentElement.setAttribute('data-theme', 'light');
        }
    })();
</script>"""

# 字体初始化脚本：同样需要提前执行，避免刷新时字体闪变。
FONT_INIT_SCRIPT = """<script id="font-init">
    (function () {
        try {
            var raw = localStorage.getItem('blog-font');
            if (!raw) return;
            var pref = JSON.parse(raw);
            if (pref && typeof pref.stack === 'string' && pref.stack) {
                document.documentElement.style.setProperty('--font-sans', pref.stack);
            }
        } catch (e) { }
    })();
</script>"""

# 只有页面里真的出现图表时才注入这段脚本
MERMAID_SCRIPT = """<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
<script>
(function () {
    var nodes = Array.prototype.slice.call(document.querySelectorAll(".mermaid"));
    if (!nodes.length || !window.mermaid) return;

    /* 记住原始源码，切换主题后可以重新渲染 */
    var sources = nodes.map(function (el) {
        return { el: el, code: el.textContent };
    });

    var LIGHT = {
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        fontSize: "13px",
        primaryColor: "#E8F4FD",
        primaryTextColor: "#1F1F1F",
        primaryBorderColor: "#21A5E3",
        lineColor: "#9BB7CC",
        secondaryColor: "#F2F6FF",
        tertiaryColor: "#FAFAFA",
        background: "#FFFFFF",
        mainBkg: "#E8F4FD",
        nodeBorder: "#21A5E3",
        clusterBkg: "#F7FBFF",
        clusterBorder: "#CFE6F7",
        edgeLabelBackground: "#FFFFFF",
        actorBkg: "#E8F4FD",
        actorBorder: "#21A5E3",
        actorTextColor: "#1F1F1F",
        signalColor: "#404040",
        signalTextColor: "#404040",
        noteBkgColor: "#FFF8DD",
        noteBorderColor: "#FFD84D"
    };

    var DARK = {
        fontFamily: LIGHT.fontFamily,
        fontSize: "13px",
        primaryColor: "#233248",
        primaryTextColor: "#EAF2FA",
        primaryBorderColor: "#4FB8F0",
        lineColor: "#6E86A3",
        secondaryColor: "#1F2836",
        tertiaryColor: "#1B2230",
        background: "#1B2230",
        mainBkg: "#233248",
        nodeBorder: "#4FB8F0",
        clusterBkg: "#1F2836",
        clusterBorder: "#33445C",
        edgeLabelBackground: "#1B2230",
        actorBkg: "#233248",
        actorBorder: "#4FB8F0",
        actorTextColor: "#EAF2FA",
        signalColor: "#C6D2E0",
        signalTextColor: "#C6D2E0",
        noteBkgColor: "#3A3520",
        noteBorderColor: "#FFD84D"
    };

    function isDark() {
        return document.documentElement.getAttribute("data-theme") === "dark";
    }

    function render() {
        mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: "base",
            themeVariables: isDark() ? DARK : LIGHT,
            flowchart: { curve: "basis", htmlLabels: true, useMaxWidth: true },
            sequence: { useMaxWidth: true, mirrorActors: false }
        });

        /* 还原成源码，允许重新渲染 */
        sources.forEach(function (s) {
            var wrap = s.el.closest ? s.el.closest(".mermaid-wrap") : null;
            if (wrap) wrap.classList.remove("is-rendered");
            s.el.removeAttribute("data-processed");
            s.el.innerHTML = "";
            s.el.textContent = s.code;
        });

        mermaid.run({ nodes: sources.map(function (s) { return s.el; }) })
            .then(function () {
                document.querySelectorAll(".mermaid-wrap").forEach(function (el) {
                    el.classList.add("is-rendered");
                });
            })
            .catch(function (err) {
                console.error("[mermaid]", err);
            });
    }

    render();
    window.addEventListener("themechange", render);
})();
</script>"""

# ==========================================================================
# 提示框图标 (SVG)
# ==========================================================================
CALLOUT_ICONS = {
    "note": '<svg class="callout__icon" viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
    "tip": '<svg class="callout__icon" viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"></path></svg>',
    "important": '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="#8250df" aria-hidden="true"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
    "warning": '<svg class="callout__icon" viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
    "caution": '<svg class="callout__icon" viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
}

def _join_soft(lines: list[str]) -> str:
    """把多行文本按 CJK 规则拼成一段。"""
    lines = [ln.strip() for ln in lines if ln.strip()]
    out = ""
    for idx, ln in enumerate(lines):
        if idx:
            out += _joiner(lines[idx - 1], ln)
        out += ln
    return out

def render_callout(buf: list[str], c_type: str = "warning") -> str:
    body = _join_soft(buf)
    icon_svg = CALLOUT_ICONS.get(c_type, CALLOUT_ICONS["warning"])
    return (
        f'<div class="callout callout--{c_type}">\n'
        f'    <div class="callout__title">{icon_svg} {c_type.upper()}</div>\n'
        f'    <div class="callout__body">{render_inline(body)}</div>\n'
        f'</div>'
    )


def make_slug(text: str, seen: dict) -> str:
    # 1) 去掉行内 markdown 标记，避免 `**粗**` 之类混进 id
    s = re.sub(r"[`*_~\[\]()]+", "", text)
    s = s.strip().lower()

    # 2) 空白 → 连字符
    s = re.sub(r"\s+", "-", s)

    # 3) 去掉除 单词字符/汉字/连字符 以外的所有字符（含 . , ! ? 等）
    s = re.sub(r"[^\w\u4e00-\u9fff-]", "", s, flags=re.UNICODE)
    s = s.strip("-")

    base = s or "sec"
    if base in seen:
        seen[base] += 1
        return f"{base}-{seen[base]}"
    seen[base] = 0
    return base


def render_markdown(md: str, seen_slugs: dict | None = None, headings: list | None = None):
    """返回 (html, headings)。headings = [(level, id, text), ...]"""
    if seen_slugs is None:
        seen_slugs = {}
    if headings is None:
        headings = []

    lines = md.split("\n")

    # 抽走脚注定义行（形如 [^1]: 内容），正文里不渲染
    # 支持多行：后续缩进（4 空格 / 1 tab）的行都算作该脚注的续行
    filtered: list[str] = []
    i = 0
    while i < len(lines):
        m = FOOTNOTE_DEF_RE.match(lines[i].strip())
        if m:
            fid = m.group(1)
            buf = [m.group(2).strip()]
            i += 1
            while i < len(lines):
                nxt = lines[i]
                # 空行：向后看，如果后面还有缩进行才算同一条脚注
                if not nxt.strip():
                    j = i + 1
                    while j < len(lines) and not lines[j].strip():
                        j += 1
                    if j < len(lines) and INDENTED_CODE_RE.match(lines[j]):
                        buf.append("")
                        i = j
                        continue
                    break
                if INDENTED_CODE_RE.match(nxt):
                    # 去掉一层缩进（4 空格或 1 tab）
                    buf.append(nxt[1:] if nxt.startswith("\t") else nxt[4:])
                    i += 1
                else:
                    break
            _footnote_defs[fid] = "\n".join(buf).rstrip()
            continue
        filtered.append(lines[i])
        i += 1
    lines = filtered

    out: list[str] = []

    i, n = 0, len(lines)

    while i < n:
        raw = lines[i]
        s = raw.strip()

        if not s:
            i += 1
            continue

        # ---------- 围栏代码块 ----------
        fence = FENCE_OPEN_RE.match(s)
        if fence:
            lang = fence.group(1)
            i += 1
            buf = []
            while i < n and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1  # 跳过收尾 ```

            code = "\n".join(buf)
            if lang.strip().lower() in MERMAID_LANGS:
                out.append(render_mermaid(code))
            else:
                out.append(render_code_block(code, lang))
            continue

        # ---------- 块级公式 $$...$$ ----------
        if s.startswith("$$"):
            # 情况 A：单行 $$E=mc^2$$
            if len(s) > 4 and s.endswith("$$"):
                tex = s[2:-2].strip()
                i += 1
            else:
                # 情况 B：多行
                i += 1
                buf = []
                while i < n and not lines[i].rstrip().endswith("$$"):
                    buf.append(lines[i])
                    i += 1
                if i < n:
                    tail = lines[i].rstrip()[:-2]   # 去掉行尾的 $$
                    if tail.strip():
                        buf.append(tail)
                    i += 1
                tex = "\n".join(buf)

            out.append(
                '<div class="math-block">'
                + r"\[" + esc(tex) + r"\]"
                + "</div>"
            )
            continue

        # ---------- callout ----------
        if s.startswith(":::"):
            parts = s.split(maxsplit=1)
            c_type = "warning"  # 默认类型
            if len(parts) > 1:
                t = parts[1].strip().lower()
                if t in ("note", "tip", "important", "warning", "caution"):
                    c_type = t
            i += 1
            buf = []
            while i < n and not lines[i].strip().startswith(":::"):
                buf.append(lines[i])
                i += 1
            i += 1
            out.append(render_callout(buf, c_type))
            continue

        # ---------- 原生 HTML 块 ----------
        # 如果遇到常见的块级 HTML 标签开头，则视为原生 HTML 块，原样输出
        HTML_BLOCK_START_RE = re.compile(
            r"^\s*<(div|p|details|summary|table|ul|ol|li|blockquote|pre|h[1-6]|"
            r"section|article|aside|header|footer|nav|figure|figcaption|iframe|video|audio|canvas|svg)\b",
            re.I
        )
        
        if HTML_BLOCK_START_RE.match(raw):
            buf = []
            stack = []
            while i < n:
                line = lines[i]
                scan_html_tags(line, stack)

                buf.append(line)
                i += 1
                # 标签栈清空且当前行有内容时，认为 HTML 块结束
                if not stack and line.strip():
                    break
            
            # 直接原样输出，不经过 Markdown 解析
            out.append("\n".join(buf))
            continue

        # ---------- 标题 ----------
        h = HEADING_RE.match(s)
        if h:
            level = len(h.group(1))
            text = h.group(2).strip()
            hid = make_slug(text, seen_slugs)
            headings.append((level, hid, text))
            out.append(f'<h{level} id="{hid}">{render_inline(text)}</h{level}>')
            i += 1
            continue

        # ---------- Setext 标题（=== / ---） ----------
        # 条件：当前行是普通文本（不是块起始），下一行是 === 或 ---
        if (
            i + 1 < n
            and not _is_block_start(lines, i)
            and SETEXT_RE.match(lines[i + 1])
        ):
            marker = lines[i + 1].strip()[0]
            level = 1 if marker == "=" else 2
            hid = make_slug(s, seen_slugs)
            headings.append((level, hid, s))
            out.append(f'<h{level} id="{hid}">{render_inline(s)}</h{level}>')
            i += 2
            continue

        # ---------- 分隔线 ----------
        if HR_RE.match(s):
            out.append("<hr>")
            i += 1
            continue

        # ---------- 表格 ----------
        if (
            "|" in raw
            and i + 1 < n
            and TABLE_SEP_RE.match(lines[i + 1])
            and "|" in lines[i + 1]
        ):
            tbl, i = _parse_table(lines, i)
            out.append(tbl)
            continue

        # ---------- 引用 / GFM Alert ----------
        if s.startswith(">"):
            buf = []
            while i < n and lines[i].strip().startswith(">"):
                # 移除一层 > 和紧跟的一个空格（如果有）
                line = re.sub(r"^\s*>\s?", "", lines[i])
                buf.append(line)
                i += 1

            # 检查第一行是否包含 GFM Alert 语法
            first_line = buf[0].strip() if buf else ""
            alert_match = ALERT_RE.match(first_line)

            if alert_match:
                alert_type = alert_match.group(1).upper()
                c_type = alert_type.lower()
                icon_svg = CALLOUT_ICONS.get(c_type, CALLOUT_ICONS["note"])
                # 去掉第一行（标题行），将剩余内容递归渲染
                rest_md = "\n".join(buf[1:])
                inner_html, _ = render_markdown(rest_md, seen_slugs, headings)
                
                out.append(
                    f'<div class="callout callout--{c_type}">\n'
                    f'    <div class="callout__title">{icon_svg} {alert_type}</div>\n'
                    f'    <div class="callout__body">\n{inner_html}\n    </div>\n'
                    f'</div>'
                )
            else:
                # 普通引用块，将去掉一层 > 后的内容递归渲染，以支持嵌套引用
                inner_md = "\n".join(buf)
                inner_html, _ = render_markdown(inner_md, seen_slugs, headings)
                out.append(f"<blockquote>\n{inner_html}\n</blockquote>")
            continue
        # ---------- 列表（无序 / 有序 / 嵌套 / 任务列表）----------
        if LIST_ITEM_RE.match(raw):
            block, i = _parse_list(lines, i)
            out.append(block)
            continue

         # ---------- 缩进代码块 ----------
        if INDENTED_CODE_RE.match(raw):
            buf = []
            while i < n:
                line = lines[i]
                if line.startswith("    "):
                    buf.append(line[4:])
                elif line.startswith("\t"):
                    buf.append(line[1:])
                elif not line.strip():
                    # 向后窥探：如果空行后面跟着非缩进行，则代码块结束
                    j = i + 1
                    while j < n and not lines[j].strip():
                        j += 1
                    if j < n and INDENTED_CODE_RE.match(lines[j]):
                        buf.append("")  # 属于代码块内部的空行，保留
                    else:
                        break  # 代码块结束
                else:
                    break  # 遇到非缩进行，代码块结束
                i += 1
            # 移除代码块末尾多余的空行
            while buf and not buf[-1].strip():
                buf.pop()
            out.append(render_code_block("\n".join(buf), "text"))
            continue

        # ---------- 段落 ----------
        buf = [raw]                      # ← 保留原始行（含行尾空格）
        i += 1
        while i < n and lines[i].strip() and not _is_block_start(lines, i):
            buf.append(lines[i])         # ← 不再 .strip()
            i += 1

        parts = []
        for idx, line in enumerate(buf):
            if idx:
                prev = buf[idx - 1]
                # 行尾两个及以上空格，或行尾反斜杠 => 硬换行
                hard = bool(re.search(r" {2,}$", prev) or re.search(r"\\$", prev))
                parts.append("\x01" if hard else _joiner(prev, line))
            parts.append(line.strip())   # 单行收尾空格在这里丢掉

        out.append("<p>" + render_inline("".join(parts)) + "</p>")

    return "\n\n".join(out), headings


# ==========================================================================
# Front Matter
# ==========================================================================

def parse_front_matter(text: str):
    if not text.startswith("---"):
        return {}, text

    end = text.find("\n---", 3)
    if end < 0:
        return {}, text

    fm = text[3:end].strip()
    body = text[end + 4:]

    meta: dict = {}
    for line in fm.split("\n"):
        line = line.rstrip()
        if not line or line.lstrip().startswith("#") or ":" not in line:
            continue
        key, val = line.split(":", 1)
        key, val = key.strip(), val.strip()

        if key in ("tags", "keywords") and val and not val.startswith("["):
            val = [x.strip() for x in val.split(",") if x.strip()]
        elif val.startswith("[") and val.endswith("]"):
            val = [x.strip().strip("\"'") for x in val[1:-1].split(",") if x.strip()]
        elif len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
            val = val[1:-1]

        meta[key] = val

    return meta, body.lstrip("\n")


# ==========================================================================
# 组装页面
# ==========================================================================

def fill_head(head: str, css: str, meta: dict) -> str:
    """把 <style> 填回去，并替换 title / description。"""
    title = meta.get("title", "未命名")
    desc = meta.get("description", "")

    # 把分离阶段留下的注释占位换回 <style>
    head = re.sub(
        r"<!--[^\n]*?parts/style\.css[^\n]*?-->",
        lambda _: "<style>\n" + css + "\n    </style>",
        head,
    )

    # 兜底：如果没找到占位注释
    if "<style" not in head:
        head = head.replace("</head>", f"    <style>\n{css}\n    </style>\n</head>")

    # 去掉 <head> 里的 script（script 统一放到 body 底部），
    # 但保留主题 / 字体 / 简洁模式初始化脚本，它们必须在样式解析前执行
    def _drop_head_script(m: re.Match) -> str:
        block = m.group(0)
        if 'id="theme-init"' in block or "id='theme-init'" in block:
            return block
        if 'id="font-init"' in block or "id='font-init'" in block:
            return block
        if 'id="plain-init"' in block or "id='plain-init'" in block:
            return block
        return "\n"

    head = re.sub(r"\s*<script\b[\s\S]*?</script>\s*", _drop_head_script, head)

    # 兜底：模板里没有主题初始化脚本时补上
    if "theme-init" not in head:
        head = head.replace("</head>", THEME_INIT_SCRIPT + "\n</head>")

    # 兜底：模板里没有字体初始化脚本时补上
    if "font-init" not in head:
        head = head.replace("</head>", FONT_INIT_SCRIPT + "\n</head>")

    # 标题
    head = re.sub(
        r"<title>[\s\S]*?</title>",
        f"<title>{esc(title)} · 七七的折腾笔记</title>",
        head,
        count=1,
    )

    # description
    head = re.sub(
        r'<meta\s+name="description"\s+content="[^"]*"\s*/?>',
        f'<meta name="description" content="{esc_attr(desc)}">',
        head,
        count=1,
    )

    # og:title / og:description
    head = re.sub(
        r'<meta\s+property="og:title"\s+content="[^"]*"\s*/?>',
        f'<meta property="og:title" content="{esc_attr(title)}">',
        head,
        count=1,
    )
    head = re.sub(
        r'<meta\s+property="og:description"\s+content="[^"]*"\s*/?>',
        f'<meta property="og:description" content="{esc_attr(desc)}">',
        head,
        count=1,
    )

    return head


def build_meta_spans(meta: dict) -> str:
    items = []
    if meta.get("date"):
        items.append(esc(meta["date"]))
    if meta.get("category"):
        items.append(esc(meta["category"]))
    if meta.get("readtime"):
        items.append(f"约 {esc(meta['readtime'])} 分钟")
    if meta.get("author"):
        items.append(esc(meta["author"]))

    if not items:
        return "\n        "

    inner = "\n        ".join(f"<span>{x}</span>" for x in items)
    return "\n        " + inner + "\n    "


def build_tag_spans(meta: dict) -> str:
    tags = meta.get("tags") or []
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]
    if not tags:
        return '\n        <span class="chip">随笔</span>\n    '

    inner = "\n        ".join(f'<span class="chip">{esc(t)}</span>' for t in tags)
    return "\n        " + inner + "\n    "

def fill_topbar(tpl: str, meta: dict) -> str:
    """把顶栏里的 <div class="topbar__title"> 换成文章标题。"""
    return replace_between(
        tpl,
        '<div class="topbar__title">',
        "</div>",
        esc(meta.get("title", "未命名")),
    )

def fill_article_head(tpl: str, meta: dict) -> str:
    out = tpl
    out = replace_between(
        out,
        '<h1 class="article-head__title">',
        "</h1>",
        esc(meta.get("title", "未命名")),
    )
    out = replace_between(
        out,
        '<p class="article-head__desc">',
        "</p>",
        "\n                            "
        + render_inline(meta.get("description", ""))
        + "\n                        ",
    )
    out = replace_between(
        out,
        '<div class="article-head__meta">',
        "</div>",
        build_meta_spans(meta),
    )
    out = replace_between(
        out,
        '<div class="article-head__tags">',
        "</div>",
        build_tag_spans(meta),
    )
    return out


def build_toc(headings: list[tuple[int, str, str]]) -> str:
    """构建目录，支持 Markdown h1–h6。

    类名约定：
        toc__link            基础样式
        toc__link--h{N}      标题级别专属类（N = 1..6）
        toc__link--sub       h3 及更深层级的通用子级样式（兼容旧 CSS）
    另外附带 data-level 属性，方便 CSS / JS 按层级自定义缩进或字号。
    """
    if not headings:
        return '<a class="toc__link" href="#top">正文</a>'

    rows = []
    for level, hid, text in headings:
        # 防御性钳制：即使输入异常也不会生成 h7/h0 这类类名
        level = max(1, min(6, int(level)))

        classes = ["toc__link", f"toc__link--h{level}"]
        if level >= 3:
            classes.append("toc__link--sub")

        rows.append(
            f'<a class="{" ".join(classes)}" data-level="{level}" '
            f'href="#{hid}">{esc(text)}</a>'
        )

    return "\n                        ".join(rows)


def build_article_foot(meta: dict) -> str:
    if not meta.get("license") and not meta.get("updated"):
        return ""

    lic_name = meta.get("license", "")
    lic_url = meta.get("license_url", "#")
    updated = meta.get("updated") or meta.get("date", "")

    left = ""
    if lic_name:
        left = (
            "本文采用 "
            f'<a class="article-foot__link" href="{esc_attr(lic_url)}" '
            f'target="_blank" rel="noopener noreferrer">{esc(lic_name)}</a> '
            "许可协议，转载请注明出处，禁止用于商业目的。"
        )

    right = f"<span>最后更新于 {esc(updated)}</span>" if updated else ""

    return (
        '\n\n<div class="article-foot">\n'
        f'    <span class="article-foot__license">\n        {left}\n    </span>\n'
        f"    {right}\n"
        "</div>"
    )


def rebuild_scripts(scripts_html: str) -> str:
    """
    parts/scripts.html 里每个脚本被写成：
        <!-- script #1 · <script type="module"> -->
        脚本正文
    这里把它还原成真正的 <script> 标签。
    """
    chunks = re.split(r"\n(?=<!--\s*script\s*#)", scripts_html)
    out = []

    for chunk in chunks:
        chunk = chunk.strip()
        if not chunk:
            continue

        m = re.match(
            r"<!--[^\n]*?(<script\b[^>]*>)[^\n]*?-->\s*\n?(.*)",
            chunk,
            re.S,
        )
        if m:
            open_tag = m.group(1)
            body = m.group(2).strip("\n")
            out.append(f"{open_tag}\n{body}\n</script>")
        else:
            # 已经是完整 <script>…</script> 的情况
            if chunk.startswith("<script"):
                out.append(chunk)
            else:
                out.append(f"<script>\n{chunk}\n</script>")

    return "\n\n".join(out)


def build_page(meta: dict, content: str, headings, parts_dir: Path) -> str:
    head_tpl = read(parts_dir / "head.html")
    css = read(parts_dir / "style.css")
    topbar = fill_topbar(read(parts_dir / "topbar.html").strip(), meta)
    progress = read(parts_dir / "read_progress.html").strip()
    article_head_tpl = read(parts_dir / "article_head.html").strip()
    toc_tpl = read(parts_dir / "toc.html").strip()
    toc_toggle = read(parts_dir / "toc_toggle.html").strip()
    to_top = read(parts_dir / "to_top.html").strip()
    footer = read(parts_dir / "footer.html").strip()
    scripts_raw = read(parts_dir / "scripts.html")

    # 字体设置弹窗（可选部件，旧模板没有时自动跳过）
    font_modal_path = parts_dir / "font_modal.html"
    font_modal = read(font_modal_path).strip() if font_modal_path.is_file() else ""
    font_modal_block = f"{font_modal}\n\n" if font_modal else ""

    head = fill_head(head_tpl, css, meta)
    article_head = fill_article_head(article_head_tpl, meta)
    toc = replace_between(
        toc_tpl,
        '<nav class="toc__list" id="toc-list">',
        "</nav>",
        "\n                        " + build_toc(headings) + "\n                    ",
    )
    scripts = rebuild_scripts(scripts_raw)

    # 页面里出现 mermaid 图表时才注入渲染脚本
    if 'class="mermaid"' in content:
        scripts = scripts + "\n\n" + MERMAID_SCRIPT
    # 页面里出现公式时才注入 MathJax
    if ('class="math-block"' in content) or ('class="math-inline"' in content):
        scripts = scripts + "\n\n" + MATH_SCRIPT

    article_body = (
        '<div class="card article-body" id="article-body">\n\n'
        + content
        + build_article_foot(meta)
        + "\n\n</div>"
    )

    return (
        "<!DOCTYPE html>\n"
        '<html lang="zh-CN">\n\n'
        f"{head}\n\n"
        "<body>\n\n"
        f"{topbar}\n\n"
        f"{progress}\n\n"
        '<div class="wrap">\n'
        '    <div class="article-layout">\n\n'
        "        <main>\n"
        "            <article>\n\n"
        f"{indent(article_head, 12)}\n\n"
        f"{indent(article_body, 12)}\n\n"
        "            </article>\n\n"
        f"{indent(footer, 8)}\n"
        "        </main>\n\n"
        f"{indent(toc, 8)}\n\n"
        "    </div>\n"
        "</div>\n\n"
        f"{toc_toggle}\n\n"
        f"{to_top}\n\n"
        f"{font_modal_block}"
        f"{scripts}\n\n"
        "</body>\n\n"
        "</html>\n"
    )


def indent(text: str, spaces: int) -> str:
    pad = " " * spaces
    lines = text.split("\n")
    out = []
    in_pre = False
    for line in lines:
        if in_pre:
            # 在 <pre> 内部：原样保留，绝对不加缩进
            out.append(line)
            if "</pre>" in line:
                in_pre = False
        else:
            # 不在 <pre> 内部：正常添加缩进
            if line.strip():
                out.append(pad + line)
            else:
                out.append(line)
            # 遇到 <pre> 且不是单行闭合的情况，标记进入 pre 区域
            if re.search(r"<pre\b", line) and "</pre>" not in line:
                in_pre = True
    return "\n".join(out)


# ==========================================================================
# CLI
# ==========================================================================

def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="把 Markdown 渲染成与 parts/ 一致的页面")
    ap.add_argument("input", help="Markdown 文件，或包含 .md 的目录")
    ap.add_argument("-p", "--parts", default="parts", help="parts 目录（默认 parts）")
    ap.add_argument(
        "-o", "--out", default=None,
        help="输出路径：输入为文件时是 .html 路径；输入为目录时是输出目录",
    )
    ap.add_argument(
        "-r", "--recursive", action="store_true",
        help="输入为目录时递归处理子目录",
    )
    args = ap.parse_args(argv)

    in_path = Path(args.input)
    parts_dir = Path(args.parts)

    if not parts_dir.is_dir():
        print(f"找不到 parts 目录：{parts_dir}", file=sys.stderr)
        return 1

    # ---------- 单个文件 ----------
    if in_path.is_file():
        out_path = Path(args.out) if args.out else None
        return 0 if process_one(in_path, parts_dir, out_path) else 1

    # ---------- 目录 ----------
    if in_path.is_dir():
        pattern = "**/*.md" if args.recursive else "*.md"
        files = sorted(p for p in in_path.glob(pattern) if p.is_file())
        if not files:
            print(f"目录中没有 .md 文件：{in_path}", file=sys.stderr)
            return 1

        out_root = Path(args.out) if args.out else None
        ok, bad = 0, 0

        for idx, md in enumerate(files, 1):
            if out_root is not None:
                # 保留相对目录结构，方便和源文件对应
                rel = md.relative_to(in_path)
                out_path = out_root / rel.with_suffix(".html")
            else:
                out_path = None  # 与 .md 同目录
            print(f"[{idx}/{len(files)}]", end=" ")
            if process_one(md, parts_dir, out_path):
                ok += 1
            else:
                bad += 1

        print(f"\n完成：成功 {ok}，失败 {bad}，共 {len(files)} 个文件")
        return 0 if bad == 0 else 1

    print(f"输入路径不存在：{in_path}", file=sys.stderr)
    return 1

def process_one(md_path: Path, parts_dir: Path, out_path: Path | None = None) -> bool:
    """渲染单个 md 文件，成功返回 True。"""
    try:
        raw = md_path.read_text(encoding="utf-8")
    except Exception as e:
        print(f"✗ 读取失败：{md_path}  ({e})", file=sys.stderr)
        return False

    meta, body = parse_front_matter(raw)
    if "title" not in meta:
        meta["title"] = md_path.stem

    # ★ 每个文件开始前必须清空脚注状态
    _footnote_defs.clear()
    _footnote_order.clear()

    content, headings = render_markdown(body)
    content = add_iframe_attrs(content)

    if _footnote_order:
        items = []
        for fid in _footnote_order:
            fn_body, _ = render_markdown(_footnote_defs[fid])
            backref_html = (
                f'<a class="footnote-backref" '
                f'href="#fnref-{esc_attr(fid)}">↩</a>'
            )
            if fn_body.rstrip().endswith("</p>"):
                idx = fn_body.rfind("</p>")
                fn_body = fn_body[:idx] + " " + backref_html + fn_body[idx:]
            else:
                fn_body += " " + backref_html
            items.append(
                f'<li id="fn-{esc_attr(fid)}">\n{fn_body}\n</li>'
            )
        content += (
            '\n\n<section class="footnotes">\n<hr>\n<ol>\n'
            + "\n".join(items)
            + '\n</ol>\n</section>'
        )

    page = build_page(meta, content, headings, parts_dir)

    if out_path is None:
        out_path = md_path.with_suffix(".html")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(page, encoding="utf-8")

    print(f"✓ {md_path}  →  {out_path.resolve()}  "
          f"({len(page):,} 字符，{len(headings)} 个标题)")
    return True

if __name__ == "__main__":
    sys.exit(main())