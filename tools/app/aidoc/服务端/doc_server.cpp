// doc_server.cpp
// -----------------------------------------------------------------------------
// Inkwell 文档同步后端：给 pages/aidoc 的单文件编辑器提供「可选」的多设备同步。
//
// 设计取向
//   - 自用：单用户、单 Token，所有设备共用一个数据文件，不做账号体系。
//   - 可选：编辑器不填地址就退化成纯本地，这个服务端完全可以不跑。
//   - 不丢稿：每篇文档带 rev（递增版本号），写入时做冲突检测；
//             删除写成墓碑（deleted=true）而不是真删，否则别的设备一同步就把它复活。
//
// 编译（Windows / MinGW-w64）：
//   g++ -std=c++17 -O2 -pthread -o doc_server.exe doc_server.cpp -I . -lws2_32 -lbcrypt
//
// 编译（Linux）：
//   g++ -std=c++17 -O2 -pthread -o doc_server doc_server.cpp -I .
//   HTTPS 再加：-DCPPHTTPLIB_OPENSSL_SUPPORT -lssl -lcrypto
//
// 依赖（header-only，与本文件同级 libs/ 下）：
//   httplib.h  https://github.com/yhirose/cpp-httplib
//   json.hpp   https://github.com/nlohmann/json
//
// 配置：默认读 <可执行文件目录>/doc_server.ini；不存在会生成模板并退出。
//      用 -c/--config 指定其它路径。
// -----------------------------------------------------------------------------

#ifdef CPPHTTPLIB_OPENSSL_SUPPORT
#include <openssl/opensslv.h>
#endif

#include <libs/httplib.h>
#include <libs/json.hpp>

#include <algorithm>
#include <cctype>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <map>
#include <memory>
#include <mutex>
#include <regex>
#include <stdexcept>
#include <string>
#include <vector>

#ifdef _WIN32
#include <windows.h>
#include <bcrypt.h>
#else
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>
#endif

using json = nlohmann::json;
namespace fs = std::filesystem;

// 服务端版本号，客户端 /api/health 里会看这个字段
static const char* SERVER_VERSION = "1.0.0";

// 单篇文档的大小上限（字节）。超了就 413，别让一篇烂文把内存撑爆。
static const size_t MAX_TEXT_BYTES  = 4u * 1024u * 1024u;
static const size_t MAX_TITLE_CHARS = 200;
static const size_t MAX_ID_LEN      = 64;

// ============================ 基础字符串工具 ============================
static std::string trim(const std::string& s) {
    size_t a = s.find_first_not_of(" \t\r\n");
    if (a == std::string::npos) return "";
    size_t b = s.find_last_not_of(" \t\r\n");
    return s.substr(a, b - a + 1);
}

static std::string to_lower(std::string s) {
    std::transform(s.begin(), s.end(), s.begin(),
                   [](unsigned char c) { return (char)std::tolower(c); });
    return s;
}

static size_t utf8_len(const std::string& s) {
    size_t n = 0;
    for (unsigned char c : s) if ((c & 0xC0) != 0x80) ++n;
    return n;
}

// ============================ INI 解析器 ============================
class IniFile {
public:
    bool load(const fs::path& path) {
        std::ifstream f(path);
        if (!f) return false;

        std::string line, section;
        int lineno = 0;
        while (std::getline(f, line)) {
            ++lineno;
            if (lineno == 1 && line.size() >= 3 &&
                (unsigned char)line[0] == 0xEF &&
                (unsigned char)line[1] == 0xBB &&
                (unsigned char)line[2] == 0xBF) {
                line.erase(0, 3);
            }
            std::string s = trim(line);
            if (s.empty() || s[0] == '#' || s[0] == ';') continue;

            if (s.front() == '[') {
                auto rb = s.find(']');
                if (rb == std::string::npos)
                    throw std::runtime_error("配置文件第 " + std::to_string(lineno) +
                                             " 行：节名缺少 ']'");
                section = trim(s.substr(1, rb - 1));
                continue;
            }

            auto eq = s.find('=');
            if (eq == std::string::npos)
                throw std::runtime_error("配置文件第 " + std::to_string(lineno) +
                                         " 行：缺少 '='");
            std::string key = trim(s.substr(0, eq));
            std::string val = trim(s.substr(eq + 1));

            if (!(val.size() >= 2 &&
                  ((val.front() == '"'  && val.back() == '"') ||
                   (val.front() == '\'' && val.back() == '\'')))) {
                auto cut = val.find_first_of("#;");
                if (cut != std::string::npos) val = trim(val.substr(0, cut));
            }
            if (val.size() >= 2 &&
                ((val.front() == '"'  && val.back() == '"') ||
                 (val.front() == '\'' && val.back() == '\''))) {
                val = val.substr(1, val.size() - 2);
            }
            if (key.empty())
                throw std::runtime_error("配置文件第 " + std::to_string(lineno) +
                                         " 行：键名为空");
            data_[section][key] = val;
        }
        return true;
    }

    std::string get(const std::string& sec, const std::string& key,
                    const std::string& def = "") const {
        auto sit = data_.find(sec);
        if (sit == data_.end()) return def;
        auto kit = sit->second.find(key);
        if (kit == sit->second.end()) return def;
        return kit->second;
    }

    int get_int(const std::string& sec, const std::string& key, int def) const {
        std::string v = get(sec, key, "");
        if (v.empty()) return def;
        try { return std::stoi(v); }
        catch (...) {
            throw std::runtime_error("配置项 " + sec + "." + key +
                                     " 必须是整数，当前值：" + v);
        }
    }

    bool get_bool(const std::string& sec, const std::string& key, bool def) const {
        std::string v = to_lower(get(sec, key, ""));
        if (v.empty()) return def;
        if (v == "1" || v == "true"  || v == "yes" || v == "on")  return true;
        if (v == "0" || v == "false" || v == "no"  || v == "off") return false;
        throw std::runtime_error("配置项 " + sec + "." + key +
                                 " 必须是 true/false，当前值：" + v);
    }

private:
    std::map<std::string, std::map<std::string, std::string>> data_;
};

// ============================ 路径 ============================
// 全流程用 std::filesystem::path 而不是 std::string：
//   Windows 上 ANSI 接口遇到中文目录（比如本目录就叫「服务端」）会转错码，
//   std::ifstream 传 path 对象才会走 _wfopen。
static fs::path path_from_utf8(const std::string& s) {
#ifdef _WIN32
    if (s.empty()) return fs::path();
    int n = ::MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), nullptr, 0);
    if (n <= 0) return fs::path();
    std::wstring w((size_t)n, L'\0');
    ::MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), &w[0], n);
    return fs::path(w);
#else
    return fs::path(s);
#endif
}

// 命令行参数在 Windows 上是 ANSI（ACP），不是 UTF-8
static fs::path path_from_arg(const std::string& s) {
#ifdef _WIN32
    if (s.empty()) return fs::path();
    int n = ::MultiByteToWideChar(CP_ACP, 0, s.c_str(), (int)s.size(), nullptr, 0);
    if (n <= 0) return fs::path();
    std::wstring w((size_t)n, L'\0');
    ::MultiByteToWideChar(CP_ACP, 0, s.c_str(), (int)s.size(), &w[0], n);
    return fs::path(w);
#else
    return fs::path(s);
#endif
}

// 打印用：统一 UTF-8，免得中文路径在终端里变成问号
static std::string path_display(const fs::path& p) {
#ifdef _WIN32
    std::wstring w = p.wstring();
    if (w.empty()) return "";
    int n = ::WideCharToMultiByte(CP_UTF8, 0, w.c_str(), (int)w.size(),
                                  nullptr, 0, nullptr, nullptr);
    if (n <= 0) return "";
    std::string s((size_t)n, '\0');
    ::WideCharToMultiByte(CP_UTF8, 0, w.c_str(), (int)w.size(), &s[0], n,
                          nullptr, nullptr);
    return s;
#else
    return p.string();
#endif
}

#ifdef _WIN32
static fs::path exe_dir() {
    wchar_t buf[32768];
    DWORD n = ::GetModuleFileNameW(nullptr, buf, (DWORD)(sizeof(buf) / sizeof(buf[0])));
    if (n == 0 || n >= sizeof(buf) / sizeof(buf[0])) return fs::path(".");
    return fs::path(std::wstring(buf, n)).parent_path();
}
#else
static fs::path exe_dir() {
    char buf[4096];
    ssize_t n = ::readlink("/proc/self/exe", buf, sizeof(buf) - 1);
    if (n <= 0) return fs::path(".");
    buf[n] = '\0';
    return fs::path(buf).parent_path();
}
#endif

static fs::path default_config_path() {
    return exe_dir() / "doc_server.ini";
}

// ============================ 配置 ============================
struct Config {
    std::string bind       = "127.0.0.1";
    int         port       = 5010;
    bool        cors       = true;
    std::string cors_origin = "*";
    int         max_body_mb = 16;

    bool        https_enabled = false;
    fs::path    https_cert;
    fs::path    https_key;

    fs::path    data_file;    // docs.json
    fs::path    token_file;   // .doc_token
    std::string api_key;      // 可选静态 Key
};

static Config load_config(const fs::path& ini_path) {
    IniFile ini;
    if (!ini.load(ini_path))
        throw std::runtime_error("无法读取配置文件: " + path_display(ini_path));

    Config c;
    c.bind        = ini.get("server", "bind", "127.0.0.1");
    c.port        = ini.get_int("server", "port", 5010);
    c.cors        = ini.get_bool("server", "cors", true);
    c.cors_origin = ini.get("server", "cors_origin", "*");
    if (c.cors_origin.empty()) c.cors_origin = "*";
    c.max_body_mb = ini.get_int("server", "max_body_mb", 16);

    c.data_file  = path_from_utf8(ini.get("storage", "data_file", ""));
    c.token_file = path_from_utf8(ini.get("storage", "token_file", ""));
    if (c.data_file.empty())
        c.data_file = exe_dir() / "data" / "docs.json";
    if (c.token_file.empty())
        c.token_file = exe_dir() / ".doc_token";

    c.api_key = ini.get("auth", "api_key", "");

    c.https_enabled = ini.get_bool("https", "enabled", false);
    c.https_cert    = path_from_utf8(ini.get("https", "cert_file", ""));
    c.https_key     = path_from_utf8(ini.get("https", "key_file", ""));

    return c;
}

static void validate_config(const Config& c) {
    if (c.bind.empty())
        throw std::runtime_error("配置项 server.bind 不能为空");
    if (c.port <= 0 || c.port > 65535)
        throw std::runtime_error("配置项 server.port 必须在 1..65535 之间");
    if (c.max_body_mb < 1 || c.max_body_mb > 256)
        throw std::runtime_error("配置项 server.max_body_mb 必须在 1..256 之间");
    if (c.data_file.empty())
        throw std::runtime_error("配置项 storage.data_file 不能为空");

    if (c.https_enabled) {
        if (c.https_cert.empty())
            throw std::runtime_error("启用 HTTPS 时必须配置 https.cert_file");
        if (c.https_key.empty())
            throw std::runtime_error("启用 HTTPS 时必须配置 https.key_file");
        if (!fs::exists(c.https_cert))
            throw std::runtime_error("HTTPS 证书文件不存在: " + path_display(c.https_cert));
        if (!fs::exists(c.https_key))
            throw std::runtime_error("HTTPS 私钥文件不存在: " + path_display(c.https_key));
    }
}

static void write_config_template(const fs::path& path) {
    if (!path.parent_path().empty()) {
        std::error_code ec;
        fs::create_directories(path.parent_path(), ec);
    }

    std::ofstream f(path, std::ios::trunc);
    if (!f) throw std::runtime_error("无法创建配置文件: " + path_display(path));
    f << R"(# doc_server 配置文件（Inkwell 云同步后端）
# 改完重新运行程序即可。所有项留空都走下面的默认值。
# 部署到公网时强烈建议：bind = 127.0.0.1，只让 Nginx 反代进来。

[server]
# 监听地址（0.0.0.0 = 所有网卡；只给本机 Nginx 用就写 127.0.0.1）
bind = 127.0.0.1
# 监听端口
port = 5010
# 是否允许跨域（页面和接口不同源时必须 true）
cors = true
# 允许的来源；Nginx 同源反代时随便填，直连可写具体域名
cors_origin = *
# 单次请求体上限（MB）。长文 + 批量同步会变大，别设太小
max_body_mb = 16

[https]
# 是否由本程序直接提供 HTTPS（通常交给 Nginx，这里保持 false）
enabled = false
cert_file =
key_file =

[storage]
# 文档数据文件（JSON）绝对路径；留空 = <exe 目录>/data/docs.json
data_file =
# Token 文件；留空 = <exe 目录>/.doc_token（首次运行自动生成）
token_file =

[auth]
# 可选的静态 API Key；留空则只认 token_file 里的 Token
api_key =
)";
    f.close();
}

// ============================ 时间 ============================
static std::string now_iso() {
    std::time_t t = std::time(nullptr);
    std::tm tm{};
#ifdef _WIN32
    localtime_s(&tm, &t);
#else
    localtime_r(&t, &tm);
#endif
    char buf[64];
    std::strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%S%z", &tm);
    std::string s(buf);
    if (s.size() >= 5) s.insert(s.size() - 2, ":");
    return s;
}

static long long now_ms() {
    using namespace std::chrono;
    return (long long)duration_cast<milliseconds>(
               system_clock::now().time_since_epoch()).count();
}

// ============================ 随机与 Token ============================
#ifdef _WIN32
static bool fill_random(unsigned char* buf, size_t len) {
    NTSTATUS st = ::BCryptGenRandom(nullptr, buf, (ULONG)len,
                                    BCRYPT_USE_SYSTEM_PREFERRED_RNG);
    return st == 0;
}
#else
static bool fill_random(unsigned char* buf, size_t len) {
    std::ifstream f("/dev/urandom", std::ios::binary);
    if (!f) return false;
    f.read(reinterpret_cast<char*>(buf), (std::streamsize)len);
    return f.gcount() == (std::streamsize)len;
}
#endif

static std::string base64url(const unsigned char* data, size_t len) {
    static const char tbl[] =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    std::string out;
    out.reserve((len * 4 + 2) / 3);
    for (size_t i = 0; i < len; i += 3) {
        uint32_t v = (uint32_t)data[i] << 16;
        size_t rem = len - i;
        if (rem > 1) v |= (uint32_t)data[i + 1] << 8;
        if (rem > 2) v |= (uint32_t)data[i + 2];
        out.push_back(tbl[(v >> 18) & 0x3F]);
        out.push_back(tbl[(v >> 12) & 0x3F]);
        if (rem > 1) out.push_back(tbl[(v >> 6) & 0x3F]);
        if (rem > 2) out.push_back(tbl[v & 0x3F]);
    }
    return out;
}

static std::string gen_token() {
    unsigned char buf[32];
    if (!fill_random(buf, sizeof(buf))) {
        // 系统随机源都拿不到时别假装安全：用时间 + 地址搅一遍，至少每次不一样
        uint64_t seed = (uint64_t)now_ms() ^ (uint64_t)(uintptr_t)&buf;
        for (size_t i = 0; i < sizeof(buf); ++i) {
            seed = seed * 6364136223846793005ULL + 1442695040888963407ULL;
            buf[i] = (unsigned char)(seed >> 33);
        }
    }
    return base64url(buf, sizeof(buf));
}

// ============================ 原子写文件 ============================
// 先写同目录临时文件，再整体替换。读者永远看不到半截 JSON。
#ifdef _WIN32
static void atomic_write(const fs::path& path, const std::string& content) {
    if (!path.parent_path().empty()) {
        std::error_code ec;
        fs::create_directories(path.parent_path(), ec);
    }
    fs::path tmp = path;
    tmp += ".tmp";
    {
        std::ofstream f(tmp, std::ios::binary | std::ios::trunc);
        if (!f) throw std::runtime_error("无法写入临时文件: " + path_display(tmp));
        f.write(content.data(), (std::streamsize)content.size());
        f.flush();
        if (!f.good()) throw std::runtime_error("写入失败: " + path_display(tmp));
    }
    if (!::MoveFileExW(tmp.wstring().c_str(), path.wstring().c_str(),
                       MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)) {
        ::DeleteFileW(tmp.wstring().c_str());
        throw std::runtime_error("替换文件失败: " + path_display(path));
    }
}
#else
static void atomic_write(const fs::path& path, const std::string& content) {
    fs::path dir = path.parent_path();
    if (!dir.empty()) {
        std::error_code ec;
        fs::create_directories(dir, ec);
    }
    std::string d = dir.empty() ? "." : dir.string();

    std::string tmpl = d + "/.tmp-XXXXXX";
    std::vector<char> buf(tmpl.begin(), tmpl.end());
    buf.push_back('\0');

    int fd = ::mkstemp(buf.data());
    if (fd < 0)
        throw std::runtime_error("mkstemp 失败: " + std::string(std::strerror(errno)));
    std::string tmp_path(buf.data());

    try {
        size_t w = 0;
        while (w < content.size()) {
            ssize_t n = ::write(fd, content.data() + w, content.size() - w);
            if (n < 0) {
                if (errno == EINTR) continue;
                throw std::runtime_error("写入失败: " + std::string(std::strerror(errno)));
            }
            w += (size_t)n;
        }
        ::fchmod(fd, 0600);
        ::fsync(fd);
        ::close(fd);
        fd = -1;
        if (::rename(tmp_path.c_str(), path.c_str()) != 0)
            throw std::runtime_error("rename 失败: " + std::string(std::strerror(errno)));
    } catch (...) {
        if (fd >= 0) ::close(fd);
        ::unlink(tmp_path.c_str());
        throw;
    }
}
#endif

static std::string load_or_create_token(const fs::path& path) {
    if (!path.parent_path().empty()) {
        std::error_code ec;
        fs::create_directories(path.parent_path(), ec);
    }
    {
        std::ifstream in(path);
        if (in) {
            std::string tok;
            std::getline(in, tok);
            tok = trim(tok);
            if (!tok.empty()) return tok;
        }
    }
    std::string tok = gen_token();
    atomic_write(path, tok + "\n");
    return tok;
}

// ============================ 鉴权 ============================
static bool constant_time_eq(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    unsigned char r = 0;
    for (size_t i = 0; i < a.size(); ++i)
        r |= (unsigned char)a[i] ^ (unsigned char)b[i];
    return r == 0;
}

static std::string get_supplied_token(const httplib::Request& req) {
    if (req.has_header("X-API-Key")) {
        std::string v = req.get_header_value("X-API-Key");
        if (!v.empty()) return v;
    }
    if (req.has_header("Authorization")) {
        std::string v = req.get_header_value("Authorization");
        if (v.size() > 7 && to_lower(v.substr(0, 7)) == "bearer ")
            return trim(v.substr(7));
    }
    if (req.has_param("key")) {
        std::string v = req.get_param_value("key");
        if (!v.empty()) return v;
    }
    return "";
}

// ============================ 错误 ============================
class ApiError : public std::runtime_error {
public:
    int code;
    json extra;                       // 409 时塞服务器现有版本
    ApiError(const std::string& msg, int c = 400)
        : std::runtime_error(msg), code(c) {}
    ApiError(const std::string& msg, int c, json e)
        : std::runtime_error(msg), code(c), extra(std::move(e)) {}
};

static void require_key(const httplib::Request& req, const Config& cfg,
                        const std::string& token) {
    std::string supplied = get_supplied_token(req);
    if (supplied.empty())
        throw ApiError("缺少 Token（X-API-Key / Authorization: Bearer / ?key=）", 401);

    bool ok = false;
    if (!cfg.api_key.empty() && constant_time_eq(supplied, cfg.api_key)) ok = true;
    if (!ok && !token.empty() && constant_time_eq(supplied, token)) ok = true;
    if (!ok) throw ApiError("Token 不对", 401);
}

// ============================ 文档模型 ============================
struct Doc {
    std::string id;
    std::string title;
    std::string text;
    long long   createdAt = 0;
    long long   updatedAt = 0;
    long long   rev       = 0;
    bool        deleted   = false;
};

static json doc_json(const Doc& d) {
    return json{
        {"id",        d.id},
        {"title",     d.title},
        {"text",      d.text},
        {"createdAt", d.createdAt},
        {"updatedAt", d.updatedAt},
        {"rev",       d.rev},
        {"deleted",   d.deleted},
    };
}

// 数据文件：单个 JSON 对象，转储成紧凑格式（文档多了体积差一倍）
class DocStore {
public:
    void open(const fs::path& path) {
        std::lock_guard<std::mutex> lk(mu_);
        path_ = path;
        load_locked();
    }

    json list(long long since) {
        std::lock_guard<std::mutex> lk(mu_);
        json arr = json::array();
        for (auto& kv : docs_)
            if (kv.second.rev > since) arr.push_back(doc_json(kv.second));
        return json{
            {"rev",     rev_},
            {"updated", updated_},
            {"count",   arr.size()},
            {"total",   docs_.size()},
            {"docs",    arr},
        };
    }

    bool get(const std::string& id, json& out) {
        std::lock_guard<std::mutex> lk(mu_);
        auto it = docs_.find(id);
        if (it == docs_.end()) return false;
        out = doc_json(it->second);
        return true;
    }

    // 返回 0 = 成功（out 为落库后的文档）；1 = 冲突（out 为服务器现有版本）
    int put(const std::string& id, const std::string& title, const std::string& text,
            long long createdAt, long long updatedAt,
            bool hasBase, long long baseRev, json& out) {
        std::lock_guard<std::mutex> lk(mu_);

        auto it = docs_.find(id);
        if (it != docs_.end() && !it->second.deleted) {
            const Doc& cur = it->second;
            bool ok = (hasBase && baseRev == cur.rev) || (updatedAt >= cur.updatedAt);
            if (!ok) {
                out = doc_json(cur);
                return 1;
            }
            // 内容一模一样就不必刷 rev，省得每次同步都产生一个空版本
            if (cur.title == title && cur.text == text && !cur.deleted) {
                out = doc_json(cur);
                return 0;
            }
        }

        Doc old;
        bool had = it != docs_.end();
        if (had) old = it->second;

        Doc d;
        d.id        = id;
        d.title     = title;
        d.text      = text;
        d.createdAt = createdAt > 0 ? createdAt : (had ? old.createdAt : now_ms());
        d.updatedAt = updatedAt > 0 ? updatedAt : now_ms();
        d.deleted   = false;
        d.rev       = ++rev_;
        updated_    = now_ms();
        docs_[id]   = d;

        try {
            save_locked();
        } catch (...) {
            if (had) docs_[id] = old; else docs_.erase(id);
            --rev_;
            throw;
        }
        out = doc_json(d);
        return 0;
    }

    // 软删除：写成墓碑，别的设备靠它知道「这篇是真没了」而不是「没同步到」
    bool remove(const std::string& id, long long updatedAt, json& out) {
        std::lock_guard<std::mutex> lk(mu_);
        auto it = docs_.find(id);
        if (it == docs_.end()) return false;

        Doc old = it->second;
        Doc& d = it->second;
        d.deleted   = true;
        d.title     = "";
        d.text      = "";
        d.updatedAt = updatedAt > 0 ? updatedAt : now_ms();
        d.rev       = ++rev_;
        updated_    = now_ms();

        try {
            save_locked();
        } catch (...) {
            docs_[id] = old;
            --rev_;
            throw;
        }
        out = doc_json(d);
        return true;
    }

    struct Stats { long long rev; size_t total; size_t alive; };
    Stats stats() {
        std::lock_guard<std::mutex> lk(mu_);
        size_t alive = 0;
        for (auto& kv : docs_) if (!kv.second.deleted) ++alive;
        return Stats{rev_, docs_.size(), alive};
    }

    // 墓碑攒久了也该清，超过 90 天的直接抹掉（前提是各设备早就同步过了）
    void purge_tombstones(long long older_than_ms) {
        std::lock_guard<std::mutex> lk(mu_);
        bool changed = false;
        for (auto it = docs_.begin(); it != docs_.end(); ) {
            if (it->second.deleted && it->second.updatedAt < older_than_ms) {
                it = docs_.erase(it);
                changed = true;
            } else {
                ++it;
            }
        }
        if (changed) save_locked();
    }

private:
    void load_locked() {
        docs_.clear();
        rev_ = 0;
        updated_ = 0;

        std::ifstream f(path_);
        if (!f) return;

        json j;
        try {
            f >> j;
        } catch (...) {
        // 文件坏了：留个备份再从空库开始，总比把好数据覆盖了强
        fs::path bak = path_;
        bak += ".broken";
        std::error_code ec;
        fs::copy_file(path_, bak, fs::copy_options::overwrite_existing, ec);
        std::cerr << "[doc-server] 数据文件损坏，已备份到 " << path_display(bak) << "\n";
        return;
        }
        if (!j.is_object()) return;

        rev_     = j.value("rev", 0LL);
        updated_ = j.value("updated", 0LL);

        auto it = j.find("docs");
        if (it == j.end() || !it->is_object()) return;

        for (auto& kv : it->items()) {
            const json& v = kv.value();
            if (!v.is_object()) continue;
            Doc d;
            d.id        = kv.key();
            d.title     = v.value("title", "");
            d.text      = v.value("text", "");
            d.createdAt = v.value("createdAt", 0LL);
            d.updatedAt = v.value("updatedAt", 0LL);
            d.rev       = v.value("rev", 0LL);
            d.deleted   = v.value("deleted", false);
            rev_ = std::max(rev_, d.rev);
            docs_[d.id] = d;
        }
    }

    void save_locked() {
        json j = json::object();
        j["v"]       = 1;
        j["rev"]     = rev_;
        j["updated"] = updated_;
        json docs = json::object();
        for (auto& kv : docs_) docs[kv.first] = doc_json(kv.second);
        j["docs"] = docs;
        atomic_write(path_, j.dump());
    }

    std::mutex mu_;
    fs::path path_;
    std::map<std::string, Doc> docs_;
    long long rev_ = 0;
    long long updated_ = 0;
};

// ============================ 校验 ============================
static std::string check_id(const std::string& raw) {
    if (raw.empty() || raw.size() > MAX_ID_LEN)
        throw ApiError("文档 id 长度必须在 1..64 之间");
    for (unsigned char c : raw)
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
              (c >= '0' && c <= '9') || c == '-' || c == '_'))
            throw ApiError("文档 id 只允许字母、数字、- 和 _");
    return raw;
}

static std::string check_title(const json& v) {
    if (v.is_null()) return "未命名文档";
    if (!v.is_string()) throw ApiError("title 必须是字符串");
    std::string s = v.get<std::string>();
    if (s.find('\0') != std::string::npos) s.erase(std::remove(s.begin(), s.end(), '\0'), s.end());
    if (utf8_len(s) > MAX_TITLE_CHARS)
        throw ApiError("title 过长（最多 200 字）");
    return s.empty() ? "未命名文档" : s;
}

static std::string check_text(const json& v) {
    if (v.is_null()) return "";
    if (!v.is_string()) throw ApiError("text 必须是字符串");
    std::string s = v.get<std::string>();
    if (s.size() > MAX_TEXT_BYTES)
        throw ApiError("单篇正文过大（上限 4MB）", 413);
    return s;
}

static long long check_ts(const json& v, const char* field) {
    if (v.is_null()) return 0;
    if (v.is_number_integer()) {
        long long n = v.get<long long>();
        return n > 0 ? n : 0;
    }
    if (v.is_number_float()) {
        double d = v.get<double>();
        return d > 0 ? (long long)d : 0;
    }
    if (v.is_string()) {
        // 容许传空串（前端偶尔会这么干），其它字符串按毫秒数试一次
        std::string s = trim(v.get<std::string>());
        if (s.empty()) return 0;
        try { return std::stoll(s); } catch (...) {}
    }
    throw ApiError(std::string(field) + " 必须是毫秒时间戳（数字）");
}

// ============================ 响应工具 ============================
static void send_json(httplib::Response& res, const json& j, int status = 200) {
    res.status = status;
    res.set_content(j.dump(), "application/json; charset=utf-8");
}

static void send_error(httplib::Response& res, const std::string& msg, int status,
                       const json& extra = json()) {
    json j = {{"ok", false}, {"error", msg}};
    if (!extra.is_null()) j.update(extra);
    send_json(res, j, status);
}

// ============================ 处理函数 ============================
static void handle_health(httplib::Response& res, DocStore& store) {
    DocStore::Stats st = store.stats();
    send_json(res, json{
        {"ok", true},
        {"service", "inkwell-doc-server"},
        {"version", SERVER_VERSION},
        {"time", now_iso()},
        {"rev", st.rev},
        {"docs", st.alive},
        {"tombstones", st.total - st.alive},
    });
}

static void handle_list(const httplib::Request& req, httplib::Response& res,
                        DocStore& store, const Config& cfg, const std::string& token) {
    require_key(req, cfg, token);
    long long since = 0;
    if (req.has_param("since")) {
        try { since = std::stoll(req.get_param_value("since")); } catch (...) { since = 0; }
    }
    json j = store.list(since);
    j["ok"] = true;
    send_json(res, j);
}

static void handle_get(const httplib::Request& req, httplib::Response& res,
                       DocStore& store, const Config& cfg, const std::string& token) {
    require_key(req, cfg, token);
    std::string id = check_id(req.matches[1]);
    json d;
    if (!store.get(id, d)) throw ApiError("文档不存在", 404);
    send_json(res, json{{"ok", true}, {"doc", d}});
}

static void handle_put(const httplib::Request& req, httplib::Response& res,
                       DocStore& store, const Config& cfg, const std::string& token) {
    require_key(req, cfg, token);
    std::string id = check_id(req.matches[1]);

    json body;
    try {
        body = json::parse(req.body);
    } catch (const std::exception& e) {
        throw ApiError(std::string("请求体不是合法 JSON（") + e.what() +
                       "）；正文必须是 UTF-8 编码");
    }
    if (!body.is_object()) throw ApiError("请求体必须是 JSON 对象");

    std::string title = check_title(body.contains("title") ? body["title"] : json());
    std::string text  = check_text(body.contains("text") ? body["text"] : json());
    long long createdAt = check_ts(body.contains("createdAt") ? body["createdAt"] : json(), "createdAt");
    long long updatedAt = check_ts(body.contains("updatedAt") ? body["updatedAt"] : json(), "updatedAt");
    if (updatedAt == 0) updatedAt = now_ms();
    if (createdAt == 0) createdAt = updatedAt;

    bool hasBase = false;
    long long baseRev = 0;
    if (body.contains("baseRev") && body["baseRev"].is_number_integer()) {
        hasBase = true;
        baseRev = body["baseRev"].get<long long>();
    }

    json out;
    int rc = store.put(id, title, text, createdAt, updatedAt, hasBase, baseRev, out);
    if (rc == 1)
        throw ApiError("冲突：服务器上的版本更新", 409, json{{"doc", out}});

    send_json(res, json{{"ok", true}, {"doc", out}, {"rev", out.value("rev", 0LL)}});
}

static void handle_delete(const httplib::Request& req, httplib::Response& res,
                          DocStore& store, const Config& cfg, const std::string& token) {
    require_key(req, cfg, token);
    std::string id = check_id(req.matches[1]);

    long long updatedAt = 0;
    if (req.has_param("updatedAt")) {
        try { updatedAt = std::stoll(req.get_param_value("updatedAt")); } catch (...) {}
    }

    json out;
    if (!store.remove(id, updatedAt, out))
        throw ApiError("文档不存在", 404);

    send_json(res, json{{"ok", true}, {"doc", out}});
}

// ============================ 命令行 ============================
static void print_usage(const char* prog) {
    std::cout <<
        "用法: " << prog << " [选项]\n"
        "\n"
        "选项:\n"
        "  -c, --config <path>   指定 INI 配置文件路径\n"
        "                        默认: <可执行文件目录>/doc_server.ini\n"
        "      --init            仅生成配置模板（若不存在）后退出\n"
        "      --token           打印当前 Token 后退出（忘了就靠它）\n"
        "  -h, --help            显示本帮助\n";
}

// ============================ main ============================
int main(int argc, char** argv) {
    fs::path config_path;
    bool init_only = false;
    bool print_token = false;

    try {
        for (int i = 1; i < argc; ++i) {
            std::string a = argv[i];
            if ((a == "-c" || a == "--config") && i + 1 < argc) {
                config_path = path_from_arg(argv[++i]);
            } else if (a == "--init") {
                init_only = true;
            } else if (a == "--token") {
                print_token = true;
            } else if (a == "-h" || a == "--help") {
                print_usage(argv[0]);
                return 0;
            } else {
                std::cerr << "[doc-server] 未知参数: " << a << "\n";
                print_usage(argv[0]);
                return 2;
            }
        }
    } catch (const std::exception& e) {
        std::cerr << "[doc-server] 参数解析失败: " << e.what() << "\n";
        return 2;
    }

    if (config_path.empty()) config_path = default_config_path();

    // ---- 配置缺失 => 生成模板 + 退出 ----
    if (!fs::exists(config_path)) {
        try {
            write_config_template(config_path);
        } catch (const std::exception& e) {
            std::cerr << "[doc-server] 生成配置模板失败: " << e.what() << "\n";
            return 1;
        }
        std::cerr << "[doc-server] 未找到配置文件，已生成模板：\n"
                  << "             " << path_display(config_path) << "\n"
                  << "[doc-server] 默认值就能跑（127.0.0.1:5010）；要改端口/路径就编辑它，然后重新运行。\n";
        return 1;
    }

    if (init_only) {
        std::cout << "[doc-server] 配置文件已存在: " << path_display(config_path) << "\n";
        return 0;
    }

    Config cfg;
    try {
        cfg = load_config(config_path);
        validate_config(cfg);
    } catch (const std::exception& e) {
        std::cerr << "[doc-server] 配置错误: " << e.what() << "\n"
                  << "[doc-server] 配置文件: " << path_display(config_path) << "\n";
        return 1;
    }

    if (print_token) {
        try {
            std::string t = load_or_create_token(cfg.token_file);
            std::cout << t << "\n";
        } catch (const std::exception& e) {
            std::cerr << "[doc-server] 读取 Token 失败: " << e.what() << "\n";
            return 1;
        }
        return 0;
    }

    try {
        std::string api_token = load_or_create_token(cfg.token_file);

        DocStore store;
        store.open(cfg.data_file);
        store.purge_tombstones(now_ms() - 90LL * 24 * 3600 * 1000);
        DocStore::Stats st = store.stats();

        std::cout << "[doc-server] 配置文件: " << config_path << "\n";
        std::cout << "[doc-server] 数据文件: " << cfg.data_file
                  << "（" << st.alive << " 篇，rev " << st.rev << "）\n";
        std::cout << "[doc-server] 协议: " << (cfg.https_enabled ? "HTTPS" : "HTTP") << "\n";
        std::cout << "[doc-server] 监听: " << cfg.bind << ":" << cfg.port << "\n";
        std::cout << "[doc-server] Token 文件: " << cfg.token_file << "\n";
        std::cout << "[doc-server] Token: " << api_token << "\n";
        std::cout << "[doc-server] 把这个 Token 填进编辑器设置里就行（--token 可再看一次）\n";
        std::cout.flush();

        std::unique_ptr<httplib::Server> svr;
        if (cfg.https_enabled) {
#ifdef CPPHTTPLIB_OPENSSL_SUPPORT
            auto ssl = std::make_unique<httplib::SSLServer>(
                cfg.https_cert.c_str(), cfg.https_key.c_str());
            if (!ssl->is_valid()) {
                std::cerr << "[doc-server] SSL 初始化失败，检查证书/私钥：\n"
                          << "              cert: " << cfg.https_cert << "\n"
                          << "              key : " << cfg.https_key << "\n";
                return 1;
            }
            svr = std::move(ssl);
#else
            std::cerr << "[doc-server] 当前可执行文件没编译进 OpenSSL，无法启用 HTTPS。\n"
                      << "[doc-server] 要么加 -DCPPHTTPLIB_OPENSSL_SUPPORT -lssl -lcrypto 重编，\n"
                      << "[doc-server] 要么把 [https] enabled 改回 false（推荐交给 Nginx）。\n";
            return 1;
#endif
        } else {
            svr = std::make_unique<httplib::Server>();
        }

        size_t max_body = (size_t)cfg.max_body_mb * 1024u * 1024u;
        svr->set_payload_max_length(max_body);
        svr->set_read_timeout(30, 0);
        svr->set_write_timeout(30, 0);
        svr->set_keep_alive_max_count(64);

        // -------- CORS --------
        if (cfg.cors) {
            svr->set_default_headers({
                {"Access-Control-Allow-Origin",  cfg.cors_origin},
                {"Access-Control-Allow-Headers", "Content-Type, X-API-Key, Authorization"},
                {"Access-Control-Allow-Methods", "GET, PUT, DELETE, OPTIONS"},
                {"Access-Control-Max-Age",       "86400"},
                {"Vary",                         "Origin"},
            });
        }

        svr->set_error_handler([max_body](const httplib::Request&, httplib::Response& res) {
            if (res.body.empty()) {
                if (res.status == 404)
                    res.set_content(R"({"ok":false,"error":"接口不存在"})",
                                    "application/json; charset=utf-8");
                else if (res.status == 413)
                    res.set_content(R"({"ok":false,"error":"请求体过大"})",
                                    "application/json; charset=utf-8");
            }
            (void)max_body;
        });

        // -------- 预检 --------
        svr->Options(R"(/api/.*)", [](const httplib::Request&, httplib::Response& res) {
            res.status = 204;
        });

        // -------- 路由 --------
        svr->Get("/api/health", [&store](const httplib::Request&, httplib::Response& res) {
            try { handle_health(res, store); }
            catch (const std::exception& e) { send_error(res, e.what(), 500); }
        });

        svr->Get("/api/docs", [&](const httplib::Request& req, httplib::Response& res) {
            try { handle_list(req, res, store, cfg, api_token); }
            catch (const ApiError& e)  { send_error(res, e.what(), e.code); }
            catch (const std::exception& e) { send_error(res, std::string("服务器错误：") + e.what(), 500); }
        });

        svr->Get(R"(/api/docs/([^/]+))",
                 [&](const httplib::Request& req, httplib::Response& res) {
            try { handle_get(req, res, store, cfg, api_token); }
            catch (const ApiError& e)  { send_error(res, e.what(), e.code); }
            catch (const std::exception& e) { send_error(res, std::string("服务器错误：") + e.what(), 500); }
        });

        svr->Put(R"(/api/docs/([^/]+))",
                 [&](const httplib::Request& req, httplib::Response& res) {
            try { handle_put(req, res, store, cfg, api_token); }
            catch (const ApiError& e) { send_error(res, e.what(), e.code, e.extra); }
            catch (const std::exception& e) { send_error(res, std::string("服务器错误：") + e.what(), 500); }
        });

        svr->Delete(R"(/api/docs/([^/]+))",
                    [&](const httplib::Request& req, httplib::Response& res) {
            try { handle_delete(req, res, store, cfg, api_token); }
            catch (const ApiError& e)  { send_error(res, e.what(), e.code); }
            catch (const std::exception& e) { send_error(res, std::string("服务器错误：") + e.what(), 500); }
        });

        if (!svr->listen(cfg.bind.c_str(), cfg.port)) {
            std::cerr << "[doc-server] 监听失败：" << cfg.bind << ":" << cfg.port << "\n";
            return 1;
        }
    } catch (const std::exception& e) {
        std::cerr << "[doc-server] 启动失败: " << e.what() << "\n";
        return 1;
    }
    return 0;
}
