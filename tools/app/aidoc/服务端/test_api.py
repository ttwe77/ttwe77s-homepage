# -*- coding: utf-8 -*-
"""doc_server 接口自测：只用标准库，避免 Windows 控制台把中文参数转成 GBK。"""
import json
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:5010"
TOKEN = sys.argv[1] if len(sys.argv) > 1 else ""
ok_count = 0
fail_count = 0


def call(method, path, body=None, token=TOKEN):
    data = None
    headers = {}
    if token:
        headers["X-API-Key"] = token
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        return e.code, json.loads(raw) if raw else {}


def check(name, cond, detail=""):
    global ok_count, fail_count
    if cond:
        ok_count += 1
        print(f"  [OK]   {name}")
    else:
        fail_count += 1
        print(f"  [FAIL] {name}  {detail}")


print("=== 1. 健康检查 ===")
st, r = call("GET", "/api/health", token="")
check("health 200", st == 200 and r.get("ok") is True, r)

print("=== 2. 鉴权 ===")
st, r = call("GET", "/api/docs", token="wrong-token")
check("错 token → 401", st == 401, r)
st, r = call("GET", "/api/docs", token="")
check("无 token → 401", st == 401, r)

print("=== 3. 新建（中文正文） ===")
text1 = "# 你好世界\n\n这是第一版正文，包含中文、English 和 emoji 🎉。\n\n- 列表项\n"
st, r = call("PUT", "/api/docs/doc0001", {
    "title": "中文标题测试",
    "text": text1,
    "createdAt": 1764500000000,
    "updatedAt": 1764500000000,
})
check("新建 200", st == 200 and r["doc"]["rev"] == 1, r)
check("正文原样返回", r.get("doc", {}).get("text") == text1)

print("=== 4. 带 baseRev 更新 ===")
text2 = text1 + "\n第二段追加。\n"
st, r = call("PUT", "/api/docs/doc0001", {
    "title": "中文标题测试 v2",
    "text": text2,
    "createdAt": 1764500000000,
    "updatedAt": 1764500005000,
    "baseRev": 1,
})
check("更新 200", st == 200 and r["doc"]["rev"] == 2, r)
check("标题已改", r.get("doc", {}).get("title") == "中文标题测试 v2")

print("=== 5. 重复写同样内容不刷 rev ===")
st, r = call("PUT", "/api/docs/doc0001", {
    "title": "中文标题测试 v2",
    "text": text2,
    "updatedAt": 1764500005000,
})
check("rev 保持 2", r.get("doc", {}).get("rev") == 2, r)

print("=== 6. 冲突检测 ===")
st, r = call("PUT", "/api/docs/doc0001", {
    "title": "旧设备版本",
    "text": "旧设备的老正文",
    "updatedAt": 1764500001000,
    "baseRev": 1,
})
check("过期 baseRev + 更旧时间 → 409", st == 409, r)
check("409 带回服务器版本", r.get("doc", {}).get("title") == "中文标题测试 v2", r)
check("正文没被覆盖", r.get("doc", {}).get("text") == text2)

print("=== 7. 本地更新（无 baseRev 但时间更新）应成功 ===")
st, r = call("PUT", "/api/docs/doc0001", {
    "title": "本地较新的版本",
    "text": text2 + "\n本地又加了一句。\n",
    "updatedAt": 1764500009000,
})
check("200", st == 200, r)
rev_after = r.get("doc", {}).get("rev")

print("=== 8. 增量拉取 since ===")
st, r = call("GET", f"/api/docs?since={rev_after}", token=TOKEN)
check("since=最新 → 0 条", st == 200 and r.get("count") == 0, r)
st, r = call("GET", "/api/docs?since=0")
check("since=0 → 全量", r.get("count") == 1, r)

print("=== 9. 删除（墓碑） ===")
st, r = call("DELETE", "/api/docs/doc0001?updatedAt=1764500010000")
check("删除 200", st == 200 and r["doc"]["deleted"] is True, r)
st, r = call("GET", "/api/docs?since=0")
check("墓碑仍在列表里", r.get("count") == 1 and r["docs"][0]["deleted"] is True, r)
check("墓碑正文已清空", r["docs"][0]["text"] == "")

print("=== 10. 参数校验 ===")
st, r = call("PUT", "/api/docs/bad!id", {"title": "x", "text": "y"})
check("非法 id → 400", st == 400, r)
st, r = call("PUT", "/api/docs/doc0002", {"title": "x" * 300, "text": "y"})
check("标题超长 → 400", st == 400, r)
st, r = call("PUT", "/api/docs/doc0002", {"title": "ok", "text": "y" * 5_000_000})
check("正文超 4MB → 413", st == 413, r)
st, r = call("PUT", "/api/docs/doc0003", {"title": 123, "text": "y"})
check("title 类型错 → 400", st == 400, r)
st, r = call("GET", "/api/docs/notexist")
check("不存在的文档 → 404", st == 404, r)

print("=== 11. CORS 预检 ===")
req = urllib.request.Request(BASE + "/api/docs", method="OPTIONS", headers={
    "Origin": "http://example.com",
    "Access-Control-Request-Method": "PUT",
})
try:
    with urllib.request.urlopen(req, timeout=5) as r:
        check("OPTIONS 204", r.status == 204, r.status)
        check("带 CORS 头", r.headers.get("Access-Control-Allow-Origin") == "*",
              r.headers.get("Access-Control-Allow-Origin"))
except urllib.error.HTTPError as e:
    check("OPTIONS 204", False, e.code)

print()
print(f"通过 {ok_count} / {ok_count + fail_count}")
sys.exit(1 if fail_count else 0)
