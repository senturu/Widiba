"""Controlla se i siti dei CF sono online, in manutenzione o non raggiungibili.
Scrive siti_cf/stato_siti.json, che il tool legge all'apertura."""
import concurrent.futures as cf
from common import load_json, save_json, host, href, fetch, classify, parse, now

ESCLUSI = {"rimosso", "non_dovuto"}


def check(h):
    status, final, headers, text, err = fetch(href(h))
    if (not status or status >= 400) and not h.startswith("www."):
        s2 = fetch("https://www." + h)
        if s2[0] and s2[0] < 400:
            status, final, headers, text, err = s2
    if not status:
        s3 = fetch("http://" + h)  # siti senza HTTPS
        if s3[0] and s3[0] < 400:
            status, final, headers, text, err = s3
            err = "Raggiungibile solo in HTTP (senza HTTPS)"
    s, why = classify(status, text, err)
    title = parse(text).title.strip()[:140] if text else ""
    return h, {"s": s, "http": status, "t": title, "why": why or (err or ""), "final": final, "at": now()}


def main():
    arch = load_json("archivio.json")
    hosts = sorted({host(s["url"]) for s in arch["siti"] if s.get("ivass") not in ESCLUSI})
    out = {}
    with cf.ThreadPoolExecutor(max_workers=10) as ex:
        for h, r in ex.map(check, hosts):
            out[h] = r
    save_json("stato_siti.json", {"aggiornato": now(), "n": len(out), "siti": out})
    from collections import Counter
    print("Siti controllati:", len(out), dict(Counter(v["s"] for v in out.values())))


if __name__ == "__main__":
    main()
