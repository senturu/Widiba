"""Funzioni comuni per le automazioni Siti CF (solo libreria standard)."""
import json, os, re, ssl, time, urllib.request, urllib.error
from html.parser import HTMLParser

ROOT = os.environ.get("GITHUB_WORKSPACE", os.getcwd())
DATA = os.path.join(ROOT, "siti_cf")
UA = "Mozilla/5.0 (compatible; WidibaSitiCF/1.0; controllo siti consulenti)"


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime())


def load_json(name, default=None):
    p = os.path.join(DATA, name)
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def save_json(name, obj):
    p = os.path.join(DATA, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def host(u):
    u = str(u or "").strip().lower()
    u = re.sub(r"^https?://", "", u)
    u = re.sub(r"^www\.", "", u)
    return re.split(r"[/?#]", u)[0]


def href(u):
    u = str(u or "").strip()
    return u if re.match(r"^https?://", u, re.I) else "https://" + u


def fetch(url, timeout=25, max_bytes=2_500_000):
    """Ritorna (status, final_url, headers, text, error)."""
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "it-IT,it;q=0.9"})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
            raw = r.read(max_bytes)
            cs = r.headers.get_content_charset() or "utf-8"
            return r.status, r.geturl(), dict(r.headers), raw.decode(cs, "replace"), None
    except urllib.error.HTTPError as e:
        try:
            body = e.read(300_000).decode("utf-8", "replace")
        except Exception:
            body = ""
        return e.code, url, dict(e.headers or {}), body, f"HTTP {e.code}"
    except ssl.SSLError as e:
        return 0, url, {}, "", f"SSL: {e}"
    except Exception as e:  # DNS, timeout, connessione rifiutata
        return 0, url, {}, "", f"{type(e).__name__}: {e}"


class Extract(HTMLParser):
    """Testo visibile, titolo, link, script e immagini di una pagina."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.text, self.links, self.scripts, self.imgs, self.iframes = [], [], [], [], []
        self.title, self._skip, self._in_title = "", 0, False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style", "noscript", "svg"):
            self._skip += 1
            if tag == "script" and a.get("src"):
                self.scripts.append(a["src"])
        if tag == "title":
            self._in_title = True
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag == "img":
            self.imgs.append((a.get("src") or "") + " | " + (a.get("alt") or ""))
        if tag == "iframe" and a.get("src"):
            self.iframes.append(a["src"])
        if tag in ("p", "div", "br", "li", "h1", "h2", "h3", "h4", "section", "footer", "header", "tr"):
            self.text.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg") and self._skip:
            self._skip -= 1
        if tag == "title":
            self._in_title = False

    def handle_data(self, d):
        if self._in_title:
            self.title += d
        if not self._skip:
            self.text.append(d)

    def result(self):
        t = re.sub(r"[ \t\r\f\v]+", " ", "".join(self.text))
        t = re.sub(r"\n\s*\n+", "\n", t).strip()
        return t


def parse(html):
    p = Extract()
    try:
        p.feed(html)
    except Exception:
        pass
    return p


MAINT = re.compile(r"(in manutenzione|modalit[aà] manutenzione|sito in costruzione|under construction|maintenance mode|coming soon|torneremo presto|stiamo lavorando|sito in allestimento|we'?ll be back soon)", re.I)
PARKED = re.compile(r"(questo dominio [eè] in vendita|domain (is )?for sale|parked (free|domain)|dominio scaduto|this domain has expired|buy this domain)", re.I)


def classify(status, text, err):
    """online | manutenzione | offline"""
    if err and not status:
        return "offline", err
    if status in (503,):
        return "manutenzione", "HTTP 503"
    if status >= 400:
        return "offline", f"HTTP {status}"
    t = parse(text).result() if text else ""
    if PARKED.search(t[:4000]):
        return "offline", "Dominio parcheggiato o in vendita"
    if MAINT.search(t[:3000]) and len(t) < 3500:
        return "manutenzione", "Pagina di manutenzione / in costruzione"
    if len(t) < 40:
        return "manutenzione", "Pagina quasi vuota"
    return "online", ""
