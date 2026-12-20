#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把 ClickPulse 的 SQLite 统计库导出为 JSON（只读，不修改原库）。

用法：
    python export_clickpulse.py                    # 自动找库，默认只导出每个按键的总次数（文件很小）
    python export_clickpulse.py --mode detail       # 详细版：分钟桶明细 + 毫秒流水 + 各种汇总
    python export_clickpulse.py --db D:\\path\\events.sqlite3   # 手动指定数据库路径
    python export_clickpulse.py --out keys.json     # 手动指定输出路径

找库顺序（取第一个存在的）：
    --db 参数 > 环境变量 CLICKPULSE_DB > 当前目录 > 脚本目录 >
    %LOCALAPPDATA%\\ClickPulse\\ > ~/.local/share/ClickPulse/ >
    ~/Library/Application Support/ClickPulse/

默认模式（counts）输出：
    {
      "source": {...},
      "totals": [
        {"device": "keyboard", "code": 13, "key": "=", "total": 4022},
        ...
      ]
    }

注意：
    - 键名按 ClickPulse 的统一物理键码映射（Windows 扫描码已先规范化为 macOS VK），
      仅作参考；原始 code 一并保留。
    - 键盘事件的 code = 2**40 + 原生键码；详细版会自动减去该标志位。
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sqlite3
from pathlib import Path

DB_FILENAME = "events.sqlite3"
DEFAULT_OUT_COUNTS = Path(__file__).resolve().parent / "clickpulse_key_counts.json"
DEFAULT_OUT_DETAIL = Path(__file__).resolve().parent / "clickpulse_keys_export.json"

KEY_FLAG = 1 << 40  # 1099511627776，键盘事件的高位标志


def candidate_db_paths(explicit: Path | None = None) -> list[Path]:
    """按优先级列出可能存放 events.sqlite3 的位置。"""
    candidates: list[Path] = []

    if explicit:
        candidates.append(explicit)

    env_db = os.environ.get("CLICKPULSE_DB")
    if env_db:
        candidates.append(Path(env_db))

    here = Path(__file__).resolve().parent
    candidates.extend([
        Path.cwd() / DB_FILENAME,
        here / DB_FILENAME,
    ])

    localappdata = os.environ.get("LOCALAPPDATA")
    if localappdata:
        local = Path(localappdata)
        candidates.append(local / "ClickPulse" / DB_FILENAME)
        # 有些安装目录会在 LOCALAPPDATA 下多套一层，浅搜一层足够
        candidates.extend(local.glob("*/ClickPulse/" + DB_FILENAME))

    xdg_data = os.environ.get("XDG_DATA_HOME")
    if xdg_data:
        candidates.append(Path(xdg_data) / "ClickPulse" / DB_FILENAME)

    home = Path.home()
    candidates.extend([
        home / "AppData" / "Local" / "ClickPulse" / DB_FILENAME,
        home / ".local" / "share" / "ClickPulse" / DB_FILENAME,
        home / "Library" / "Application Support" / "ClickPulse" / DB_FILENAME,
    ])

    # 去重保序
    seen: set[str] = set()
    unique: list[Path] = []
    for p in candidates:
        p = p.expanduser()
        key = os.path.normcase(os.path.abspath(str(p)))
        if key not in seen:
            seen.add(key)
            unique.append(p)
    return unique


def find_db(explicit: Path | None = None) -> Path:
    """找到第一个存在的数据库；找不到时给出清晰提示。"""
    paths = candidate_db_paths(explicit)
    for p in paths:
        if p.is_file():
            return p.resolve()

    searched = "\n".join(f"  - {p}" for p in paths)
    raise FileNotFoundError(
        "没找到 events.sqlite3。按这些位置找过：\n"
        + searched
        + "\n\n可以用 --db 指定路径，或设置环境变量 CLICKPULSE_DB。"
    )

MOUSE_NAMES = {
    1: "left",
    2: "right",
    3: "middle",
    4: "x1",
    5: "x2",
}

# ClickPulse 的 native_key_totals 存的是统一物理键码：Windows 扫描码会由客户端
# 先按 src/windows_input.rs::canonical_code 规范化为 macOS 虚拟键码（VK）；
# 无扫描码的媒体键等则以 0x18000 | VK 的形式落库。
KEY_NAMES = {
    0: "A", 1: "S", 2: "D", 3: "F", 4: "H", 5: "G", 6: "Z", 7: "X", 8: "C", 9: "V",
    10: "§", 11: "B", 12: "Q", 13: "W", 14: "E", 15: "R", 16: "Y", 17: "T",
    18: "1", 19: "2", 20: "3", 21: "4", 22: "6", 23: "5", 24: "=", 25: "9",
    26: "7", 27: "-", 28: "8", 29: "0", 30: "]", 31: "O", 32: "U", 33: "[",
    34: "I", 35: "P", 36: "Enter", 37: "L", 38: "J", 39: "'", 40: "K",
    41: ";", 42: "\\", 43: ",", 44: "/", 45: "N", 46: "M", 47: ".",
    48: "Tab", 49: "Space", 50: "`", 51: "Backspace",
    53: "Esc", 54: "Right Win", 55: "Windows", 56: "Left Shift",
    57: "CapsLock", 58: "Left Alt", 59: "Left Ctrl", 60: "Right Shift",
    61: "Right Alt", 62: "Right Ctrl", 63: "Menu",
    64: "F17", 65: "NumPad .", 67: "NumPad *", 69: "NumPad +",
    71: "NumLock", 72: "Volume Up", 73: "Volume Down", 74: "Mute",
    75: "NumPad /", 76: "NumPad Enter", 78: "NumPad -",
    79: "F18", 80: "F19", 81: "NumPad =", 82: "NumPad 0", 83: "NumPad 1",
    84: "NumPad 2", 85: "NumPad 3", 86: "NumPad 4", 87: "NumPad 5",
    88: "NumPad 6", 89: "NumPad 7", 90: "F20", 91: "NumPad 8", 92: "NumPad 9",
    93: "JIS ¥", 94: "JIS _", 95: "NumPad ,",
    96: "F5", 97: "F6", 98: "F7", 99: "F3", 100: "F8", 101: "F9",
    102: "Eisu", 103: "F11", 104: "Kana", 105: "F13", 106: "F16",
    107: "F14", 109: "F10", 110: "Menu", 111: "F12", 113: "F15",
    114: "Insert", 115: "Home", 116: "Page Up", 117: "Delete",
    118: "F4", 119: "End", 120: "F2", 121: "Page Down", 122: "F1",
    123: "Left", 124: "Right", 125: "Down", 126: "Up",
    # 扩展/特殊键
    0x10046: "ScrollLock",
    0x10137: "PrintScreen",
    0x10245: "Pause",
    0x1005B: "Left Win",       # 无扫描码时按 VK 落库的左 Win
    0x180AD: "Mute",           # 无扫描码的媒体键（VK 0xAD）
    0x180AE: "Volume Down",    # VK 0xAE
    0x180AF: "Volume Up",      # VK 0xAF
    # 以下是无扫描码的标准 Windows 媒体/启动键，本机实测全部来自 Fn+F1..F12
    # （键盘固件把 Fn 层直接翻译成这些 VK，Fn 本身系统收不到）：
    0x180AC: "Browser Home",   # VK 0xAC  Fn+F2 浏览器主页
    0x180B0: "Next Track",     # VK 0xB0  Fn+F9 下一曲
    0x180B1: "Prev Track",     # VK 0xB1  Fn+F7 上一曲
    0x180B2: "Media Stop",     # VK 0xB2  Fn+F6 停止
    0x180B3: "Play/Pause",     # VK 0xB3  Fn+F8 播放/暂停
    0x180B4: "Launch Mail",    # VK 0xB4  Fn+F3 邮件
    0x180B5: "Media Select",   # VK 0xB5  Fn+F5 默认音乐播放器
    0x180B6: "Launch App1",    # VK 0xB6  Fn+F1 资源管理器
    0x180B7: "Launch App2",    # VK 0xB7  Fn+F4 计算器
}


def dev_name(dev: int) -> str:
    return {0: "mouse", 1: "keyboard"}.get(dev, f"unknown_{dev}")


def native_key_code(raw_code: int) -> int:
    """键盘事件里剥掉 2**40 标志位；其它情况按原样返回。"""
    return raw_code - KEY_FLAG if raw_code >= KEY_FLAG else raw_code


def key_name(dev: int, raw_code: int) -> str:
    if dev == 0:
        return MOUSE_NAMES.get(raw_code, f"mouse_{raw_code}")
    if dev == 1:
        code = native_key_code(raw_code)
        return KEY_NAMES.get(code, f"code_{code}")
    return f"code_{raw_code}"


def iso_bucket(bucket: int) -> str:
    return dt.datetime.fromtimestamp(bucket * 60).isoformat(timespec="seconds")


def iso_ms(ts_ms: int) -> str:
    return dt.datetime.fromtimestamp(ts_ms / 1000).isoformat(timespec="milliseconds")


def table_exists(cur: sqlite3.Cursor, name: str) -> bool:
    return cur.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (name,)
    ).fetchone() is not None


def export(db_path: Path) -> dict:
    if not db_path.exists():
        raise FileNotFoundError(f"数据库不存在：{db_path}")

    uri = db_path.resolve().as_uri() + "?mode=ro"
    con = sqlite3.connect(uri, uri=True)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    tables = [
        r[0] for r in cur.execute(
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
        )
    ]
    row_counts = {
        t: cur.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tables
    }

    # 元数据
    metadata = {}
    if table_exists(cur, "clickpulse_metadata"):
        metadata = {r["key"]: r["value"] for r in cur.execute(
            "SELECT key, value FROM clickpulse_metadata ORDER BY key"
        )}

    # 原始分钟桶事件
    events = []
    if table_exists(cur, "events"):
        for r in cur.execute(
            "SELECT bucket, dev, code, cnt FROM events ORDER BY bucket, dev, code"
        ):
            events.append({
                "bucket": r["bucket"],
                "time": iso_bucket(r["bucket"]),
                "dev": r["dev"],
                "device": dev_name(r["dev"]),
                "code": r["code"],
                "native_code": native_key_code(r["code"]) if r["dev"] == 1 else r["code"],
                "key": key_name(r["dev"], r["code"]),
                "cnt": r["cnt"],
            })

    # 毫秒级次数流水（没有键码）
    recent_counts = []
    if table_exists(cur, "recent_counts"):
        for r in cur.execute(
            "SELECT ts_ms, dev, cnt FROM recent_counts ORDER BY ts_ms, dev"
        ):
            recent_counts.append({
                "ts_ms": r["ts_ms"],
                "time": iso_ms(r["ts_ms"]),
                "dev": r["dev"],
                "device": dev_name(r["dev"]),
                "cnt": r["cnt"],
            })

    summary: dict = {}

    # 按设备 + 按键汇总
    summary["by_key"] = []
    if table_exists(cur, "events"):
        for r in cur.execute(
            """
            SELECT dev, code, SUM(cnt) AS total,
                   MIN(bucket) AS first_bucket, MAX(bucket) AS last_bucket
            FROM events
            GROUP BY dev, code
            ORDER BY total DESC
            """
        ):
            summary["by_key"].append({
                "dev": r["dev"],
                "device": dev_name(r["dev"]),
                "code": r["code"],
                "native_code": native_key_code(r["code"]) if r["dev"] == 1 else r["code"],
                "key": key_name(r["dev"], r["code"]),
                "total": r["total"],
                "first_time": iso_bucket(r["first_bucket"]),
                "last_time": iso_bucket(r["last_bucket"]),
            })

    # 按设备汇总
    summary["by_device"] = [
        {
            "dev": r["dev"],
            "device": dev_name(r["dev"]),
            "total": r["total"],
            "buckets": r["buckets"],
        }
        for r in cur.execute(
            "SELECT dev, SUM(cnt) AS total, COUNT(*) AS buckets "
            "FROM events GROUP BY dev ORDER BY dev"
        )
    ] if table_exists(cur, "events") else []

    # 按天 + 设备汇总
    summary["daily"] = []
    if table_exists(cur, "daily_totals"):
        summary["daily"] = [
            {
                "day": r["day"],
                "dev": r["dev"],
                "device": dev_name(r["dev"]),
                "cnt": r["cnt"],
            }
            for r in cur.execute(
                "SELECT day, dev, cnt FROM daily_totals ORDER BY day, dev"
            )
        ]

    # 累计总数
    summary["lifetime"] = []
    if table_exists(cur, "lifetime_totals"):
        summary["lifetime"] = [
            {"dev": r["dev"], "device": dev_name(r["dev"]), "cnt": r["cnt"]}
            for r in cur.execute("SELECT dev, cnt FROM lifetime_totals ORDER BY dev")
        ]

    # 鼠标按键累计
    summary["mouse_buttons"] = []
    if table_exists(cur, "mouse_button_totals"):
        summary["mouse_buttons"] = [
            {"code": r["code"], "key": key_name(0, r["code"]), "cnt": r["cnt"]}
            for r in cur.execute(
                "SELECT code, cnt FROM mouse_button_totals ORDER BY code"
            )
        ]

    # 原生键码累计
    summary["native_keys"] = []
    if table_exists(cur, "native_key_totals"):
        summary["native_keys"] = [
            {"code": r["code"], "key": key_name(1, r["code"]), "cnt": r["cnt"]}
            for r in cur.execute(
                "SELECT code, cnt FROM native_key_totals ORDER BY cnt DESC"
            )
        ]

    # 历史键码累计（可能带 2**40 标志）
    summary["historical_keys"] = []
    if table_exists(cur, "historical_key_totals"):
        summary["historical_keys"] = [
            {
                "era": r["era"],
                "code": r["code"],
                "native_code": native_key_code(r["code"]),
                "key": key_name(1, r["code"]),
                "cnt": r["cnt"],
            }
            for r in cur.execute(
                "SELECT era, code, cnt FROM historical_key_totals ORDER BY era, code"
            )
        ]

    # 快捷键（修饰位含义库中未定义，保留原始位值）
    summary["shortcuts"] = []
    if table_exists(cur, "shortcut_daily"):
        for r in cur.execute(
            """
            SELECT origin, platform, day, modifiers, code, cnt
            FROM shortcut_daily
            ORDER BY day, platform, modifiers, code
            """
        ):
            summary["shortcuts"].append({
                "origin": r["origin"],
                "platform": r["platform"],
                "day": r["day"],
                "modifiers": r["modifiers"],
                "modifier_bits": [b for b in (1, 2, 4, 8) if r["modifiers"] & b],
                "code": r["code"],
                "key": key_name(1, r["code"]),
                "cnt": r["cnt"],
            })

    con.close()

    span = None
    if events:
        span = {
            "first_event": events[0]["time"],
            "last_event": max(e["time"] for e in events),
        }

    return {
        "source": {
            "size_bytes": db_path.stat().st_size,
            "exported_at": dt.datetime.now().isoformat(timespec="seconds"),
            "time_note": "time 字段为本地时间（naive，无时区信息）",
            "key_name_note": "键名按 ClickPulse 统一物理键码映射（Windows 扫描码已规范化），仅供参考；原始 code 为准",
            "table_row_counts": row_counts,
            "time_span": span,
        },
        "metadata": metadata,
        "events": events,
        "recent_counts": recent_counts,
        "summary": summary,
    }


def export_counts(db_path: Path) -> dict:
    """只导出每个键/鼠标按钮的总按下次数，结果很小。"""
    if not db_path.exists():
        raise FileNotFoundError(f"数据库不存在：{db_path}")

    uri = db_path.resolve().as_uri() + "?mode=ro"
    con = sqlite3.connect(uri, uri=True)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    totals = []

    if table_exists(cur, "mouse_button_totals"):
        for r in cur.execute(
            "SELECT code, cnt FROM mouse_button_totals WHERE cnt > 0"
        ):
            totals.append({
                "device": "mouse",
                "code": r["code"],
                "key": key_name(0, r["code"]),
                "total": r["cnt"],
            })

    if table_exists(cur, "native_key_totals"):
        for r in cur.execute(
            "SELECT code, cnt FROM native_key_totals WHERE cnt > 0"
        ):
            totals.append({
                "device": "keyboard",
                "code": r["code"],
                "key": key_name(1, r["code"]),
                "total": r["cnt"],
            })

    con.close()

    totals.sort(key=lambda x: (-x["total"], x["device"], x["code"]))

    by_device = {}
    for item in totals:
        by_device[item["device"]] = by_device.get(item["device"], 0) + item["total"]

    return {
        "source": {
            "exported_at": dt.datetime.now().isoformat(timespec="seconds"),
            "key_name_note": "键名按 ClickPulse 统一物理键码映射（Windows 扫描码已规范化），仅供参考；原始 code 为准",
        },
        "by_device": by_device,
        "totals": totals,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="导出 ClickPulse 键盘/鼠标记录为 JSON")
    ap.add_argument("--db", type=Path, default=None, help="SQLite 文件路径（不填则自动查找）")
    ap.add_argument(
        "--mode", choices=("counts", "detail"), default="counts",
        help="counts=只要每个按键的总次数（默认，文件小）；detail=完整明细",
    )
    ap.add_argument("--out", type=Path, default=None, help="输出 JSON 路径")
    args = ap.parse_args()

    db_path = find_db(args.db)
    print(f"数据库：{db_path}")

    if args.mode == "counts":
        data = export_counts(db_path)
        default_out = DEFAULT_OUT_COUNTS
    else:
        data = export(db_path)
        default_out = DEFAULT_OUT_DETAIL

    out = (args.out or default_out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"已导出：{out}")
    if args.mode == "counts":
        print(f"按键种类：{len(data['totals'])}，按设备合计：{data['by_device']}")
        for item in data["totals"][:8]:
            print(f"  {item['device']:8s} {item['key']:10s} (code={item['code']}) : {item['total']}")
    else:
        print(f"事件行数：{len(data['events'])}，毫秒流水：{len(data['recent_counts'])}")
        for d in data["summary"]["by_device"]:
            print(f"  {d['device']}: {d['total']} 次（{d['buckets']} 个分钟桶）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
