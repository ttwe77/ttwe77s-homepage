#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""把 src/ 下的源码打成单文件 index.html。

用法：  python build.py
产物：  ../index.html  （CodeMirror 已内联，双击即可用，离线也能跑）
"""

import shutil
import subprocess
import sys
from pathlib import Path

# 中文 Windows 的 cmd 是 cp936，遇到 esbuild 日志里的 ⚡ / ✘ 这类字符会再抛
# UnicodeEncodeError。把标准流设为「编不出来就替换」，让脚本只管干活不挑终端。
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(errors="replace")
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "index.html"

NODE_CANDIDATES = [
    shutil.which("node"),
    r"E:\Windows11\0Tools\nodejs\node.exe",
    "node",
]


def find_node() -> str:
    for c in NODE_CANDIDATES:
        if c and Path(c).exists():
            return str(c)
    sys.exit("找不到 node，请把 node 加进 PATH 或改 NODE_CANDIDATES")


def build_vendor() -> str:
    node = find_node()
    esbuild = ROOT / "node_modules" / "esbuild" / "bin" / "esbuild"
    if not esbuild.exists():
        sys.exit("缺 esbuild，先在 src/ 里跑 npm install")
    out = ROOT / ".cm.bundle.js"
    cmd = [
        node, str(esbuild), str(ROOT / "cmentry.js"),
        "--bundle", "--format=iife", "--global-name=CM",
        "--minify", "--target=chrome110",
        "--outfile=" + str(out),
    ]
    # 注意：不要用 text=True。esbuild 成功时也会往 stderr 打一句「⚡ Done in 29ms」，
    # 那个 ⚡ 是 UTF-8 的 e2 9a a1；中文 Windows 的 subprocess 会按 cp936 解码，
    # 于是读取线程抛 UnicodeDecodeError（截图看起来像构建炸了，其实产物已经写好）。
    # 这里先收原始字节，自己按 UTF-8 解，解不出来就替换掉，永不炸。
    r = subprocess.run(cmd, capture_output=True)
    logs = (r.stdout + r.stderr).decode("utf-8", "replace").strip()
    if r.returncode != 0:
        print(logs)
        sys.exit("esbuild 打包失败（返回码 {}）".format(r.returncode))
    return out.read_text(encoding="utf-8")


def main() -> None:
    vendor = build_vendor()
    app = (ROOT / "app.js").read_text(encoding="utf-8")
    shell = (ROOT / "shell.html").read_text(encoding="utf-8")

    # 防止脚本块被提前闭合；顺带避开 str.replace 的 $ 转义
    def safe(js: str) -> str:
        return js.replace("</script", "<\\/script")

    html = shell.replace("/*__CM__*/", safe(vendor))
    html = html.replace("/*__APP__*/", safe(app))
    OUT.write_text(html, encoding="utf-8")

    kb = len(html.encode("utf-8")) / 1024
    print(f"已生成 {OUT}  ({kb:.0f} KB)")


if __name__ == "__main__":
    main()
