#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 history/env-YYYY-MM-DD.json 迁移成紧凑列式，并重建月/年聚合。

  日文件  {"v":1,"d":"2026-12-17","dev":"...","s":10,"m0":0,"p":[t,h,p,...]}
  月聚合  hourly/YYYY-MM.json  {"v":1,"m":"2026-12","days":[{"d":"...","h":[[t,h,p,n],...]}]}
  年聚合  daily/YYYY.json     {"v":1,"y":2026,"days":[{"d":"...","v":[tA,tMin,tMax,hA,hMin,hMax,pA,pMin,pMax,n]}]}

数值统一放大 10 倍存整数；null 表示缺测。脚本可重复执行：
已经是新格式的日文件会原样参与聚合，不会二次换算。

用法：
  python3 compact_env_history.py --dir /home/ttwe77/https/status/data/history
  python3 compact_env_history.py --dir ... --dry-run
"""

import argparse
import glob
import json
import os
import re
import sys
import tempfile

SCALE = 10
MINUTES = 1440
TS_RE = re.compile(r"[T ](\d{2}):(\d{2})")
NAME_RE = re.compile(r"env-(\d{4}-\d{2}-\d{2})\.json$")


def to_tenth(v):
    return int(round(float(v) * 10))


def atomic_write(path, text):
    d = os.path.dirname(path) or "."
    os.makedirs(d, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=d, prefix=".tmp-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def parse_day(doc):
    """返回 {'t': [...], 'h': [...], 'p': [...], 'dev': ''}，值均为 x10 整数或 None。"""
    t = [None] * MINUTES
    h = [None] * MINUTES
    p = [None] * MINUTES
    dev = ""

    if isinstance(doc, dict) and doc.get("v") == 1 and isinstance(doc.get("p"), list):
        arr = doc["p"]
        m0 = int(doc.get("m0") or 0)
        scale = doc.get("s") or SCALE
        for k in range(0, len(arr) - 2, 3):
            mi = m0 + k // 3
            if mi < 0 or mi >= MINUTES:
                continue
            vals = arr[k:k + 3]
            if scale != SCALE:
                vals = [None if v is None else int(round(float(v) * SCALE / scale)) for v in vals]
            else:
                vals = [None if v is None else int(v) for v in vals]
            t[mi], h[mi], p[mi] = vals
        if isinstance(doc.get("dev"), str):
            dev = doc["dev"]
        return {"t": t, "h": h, "p": p, "dev": dev}

    for pt in (doc.get("points") or []) if isinstance(doc, dict) else []:
        if not isinstance(pt, dict):
            continue
        ts = pt.get("ts")
        if not isinstance(ts, str):
            continue
        m = TS_RE.search(ts)
        if not m:
            continue
        hh, mm = int(m.group(1)), int(m.group(2))
        if hh > 23 or mm > 59:
            continue
        mi = hh * 60 + mm
        for key, col in (("t", t), ("h", h), ("p", p)):
            v = pt.get(key)
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                col[mi] = to_tenth(v)
        if not dev and isinstance(pt.get("device"), str):
            dev = pt["device"]

    return {"t": t, "h": h, "p": p, "dev": dev}


def compact_day(data, date):
    t, h, p = data["t"], data["h"], data["p"]
    first, last = -1, -1
    for i in range(MINUTES):
        if t[i] is None and h[i] is None and p[i] is None:
            continue
        if first < 0:
            first = i
        last = i

    out = {"v": 1, "d": date, "s": SCALE, "m0": max(first, 0)}
    if data["dev"]:
        out["dev"] = data["dev"]

    arr = []
    if first >= 0:
        for i in range(first, last + 1):
            arr.extend((t[i], h[i], p[i]))
    out["p"] = arr
    return out


def hourly_entry(data, date):
    t, h, p = data["t"], data["h"], data["p"]
    hours = []
    for hr in range(24):
        sums = [0.0, 0.0, 0.0]
        counts = [0, 0, 0]
        any_count = 0
        cols = (t, h, p)
        for mi in range(hr * 60, (hr + 1) * 60):
            if cols[0][mi] is None and cols[1][mi] is None and cols[2][mi] is None:
                continue
            any_count += 1
            for k in range(3):
                v = cols[k][mi]
                if v is None:
                    continue
                sums[k] += v
                counts[k] += 1
        if not any_count:
            hours.append(None)
            continue
        row = []
        for k in range(3):
            row.append(int(round(sums[k] / counts[k])) if counts[k] else None)
        row.append(any_count)
        hours.append(row)
    return {"d": date, "h": hours}


def daily_entry(data, date):
    cols = (data["t"], data["h"], data["p"])
    stats = []
    for k in range(3):
        vals = [v for v in cols[k] if v is not None]
        if not vals:
            stats.extend((None, None, None))
            continue
        stats.extend((int(round(sum(vals) / len(vals))), min(vals), max(vals)))
    count = sum(1 for i in range(MINUTES)
                if cols[0][i] is not None or cols[1][i] is not None or cols[2][i] is not None)
    stats.append(count)
    return {"d": date, "v": stats}


def main():
    ap = argparse.ArgumentParser(description="history 数据紧凑列式化 + 聚合重建")
    default_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..",
                               "status", "data", "history")
    ap.add_argument("--dir", default=default_dir, help="history 目录（默认仓库内的 status/data/history）")
    ap.add_argument("--dry-run", action="store_true", help="只统计，不写文件")
    args = ap.parse_args()

    hist = os.path.abspath(args.dir)
    if not os.path.isdir(hist):
        print("目录不存在: %s" % hist)
        return 1

    files = sorted(glob.glob(os.path.join(hist, "env-*.json")))
    if not files:
        print("没有找到 env-*.json")
        return 1

    days = {}
    before = after = 0
    for path in files:
        m = NAME_RE.search(path)
        if not m:
            continue
        date = m.group(1)
        size = os.path.getsize(path)
        before += size
        try:
            with open(path, "r", encoding="utf-8") as f:
                doc = json.load(f)
        except Exception as e:
            print("跳过（解析失败）%s: %s" % (os.path.basename(path), e))
            continue

        data = parse_day(doc)
        days[date] = data
        text = dump(compact_day(data, date)) + "\n"
        nbytes = len(text.encode("utf-8"))
        after += nbytes
        if not args.dry_run:
            atomic_write(path, text)
        print("  %s  %6d B -> %5d B" % (date, size, nbytes))

    if not days:
        print("没有可用数据")
        return 1

    months = {}
    years = {}
    for date in sorted(days):
        data = days[date]
        months.setdefault(date[:7], []).append(hourly_entry(data, date))
        years.setdefault(date[:4], []).append(daily_entry(data, date))

    if not args.dry_run:
        for sub in ("hourly", "daily"):
            d = os.path.join(hist, sub)
            os.makedirs(d, exist_ok=True)
            for old in glob.glob(os.path.join(d, "*.json")):
                os.remove(old)

        for ym, entries in sorted(months.items()):
            doc = {"v": 1, "m": ym, "days": entries}
            atomic_write(os.path.join(hist, "hourly", ym + ".json"), dump(doc) + "\n")

        for year, entries in sorted(years.items()):
            doc = {"v": 1, "y": int(year), "days": entries}
            atomic_write(os.path.join(hist, "daily", year + ".json"), dump(doc) + "\n")

    print("-" * 48)
    print("共 %d 天，明细 %d B -> %d B（%.1f%%）" % (
        len(days), before, after, (after * 100.0 / before) if before else 0))
    print("月聚合 %d 个、年聚合 %d 个%s" % (len(months), len(years), "（dry-run 未写入）" if args.dry_run else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
