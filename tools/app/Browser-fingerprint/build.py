#!/usr/bin/env python3
"""把 src/ 下的模板、样式与脚本合并成单文件 index.html。

用法：
    python build.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = ROOT / "index.html"

STYLE_FILE = "style.css"
TEMPLATE_FILE = "index.html"
JS_FILES = [
    "js/core.js",
    "js/sections.js",
    "js/fingerprint.js",
    "js/inference.js",
    "js/sensors.js",
    "js/sensors-device.js",
    "js/permissions-cards.js",
]

BANNER = "/* 由 build.py 自动生成 · 请修改 src/ 后重新执行 python build.py */\n"


def read(name: str) -> str:
    return (SRC / name).read_text(encoding="utf-8")


def main() -> None:
    template = read(TEMPLATE_FILE)
    css = read(STYLE_FILE)
    js = "\n\n".join(read(name) for name in JS_FILES)
    js = "(function () {\n'use strict';\n\n" + js + "\n})();\n"

    if "/* @inject:style */" not in template or "/* @inject:script */" not in template:
        raise SystemExit("模板缺少 @inject 占位符")

    html = template.replace("/* @inject:style */", BANNER + css)
    html = html.replace("/* @inject:script */", BANNER + js)

    OUT.write_text(html, encoding="utf-8")
    print(f"已生成 {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")
    print(f"  样式 {len(css.splitlines())} 行 / 脚本 {len(js.splitlines())} 行")


if __name__ == "__main__":
    main()
