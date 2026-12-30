"""Verifica di conformità dei siti autofinanziati con Claude API.
Legge il sito (home + pagine interne principali), raccoglie i segnali tecnici e chiede a Claude
di valutare la checklist (siti_cf/checklist.json). Il risultato è una PROPOSTA: nel tool
Comunicazione Rete la rivede e la conferma.
Input: variabile SITI = id separati da virgola, oppure "da_fare" (tutti i siti autofinanziati
di CF in Rete senza verifica conclusa nel semestre in corso).
Serve il secret ANTHROPIC_API_KEY. Modello: variabile CLAUDE_MODEL (default claude-sonnet-5-5)."""
import json, os, re, time, urllib.request, urllib.parse
from common import load_json, save_json, host, href, fetch, parse, classify, now

API = os.environ.get("ANTHROPIC_API_URL") or "https://api.anthropic.com/v1/messages"
MODEL = os.environ.get("CLAUDE_MODEL") or "claude-sonnet-5-5"
KEY = os.environ.get("ANTHROPIC_API_KEY", "")
PRIORITA = re.compile(r"(chi-?sono|about|profilo|contatt|privacy|cookie|note-legali|legal|news|blog|articol|primo-piano|servizi|consulen|polizz|assicura|press|media)", re.I)
TRACKERS = {"google-analytics.com": "Google Analytics", "googletagmanager.com": "Google Tag Manager", "connect.facebook.net": "Meta Pixel",
            "facebook.com/tr": "Meta Pixel", "snap.licdn.com": "LinkedIn Insight", "hotjar.com": "Hotjar", "clarity.ms": "Microsoft Clarity",
            "doubleclick.net": "Google Ads", "tiktok.com": "TikTok Pixel", "youtube.com/embed": "YouTube embed", "maps.google": "Google Maps"}
CMP = re.compile(r"(iubenda|cookiebot|cookieyes|onetrust|complianz|cookie-law-info|cookie-notice|termly|usercentrics|quantcast)", re.I)
MARCHI = re.compile(r"(fideuram|mediolanum|fineco|azimut|allianz|generali|banca ?mps|monte dei paschi|intesa|unicredit|bnl|axa|amundi|blackrock|pictet|fidelity|jp ?morgan|eurizon|anima|poste vita|bnp|cardif|mediobanca)", re.I)


def periodo(d):
    return d[:4] + ("-H1" if int(d[5:7]) <= 6 else "-H2")


def crawl(url, max_pages=10):
    pages, seen, queue = [], set(), [href(url)]
    base = host(url)
    tech = {"https": href(url).startswith("https://"), "cookie_prima_del_consenso": [], "tracker": set(), "cmp": False, "iframe": set(), "immagini_marchi": set()}
    while queue and len(pages) < max_pages:
        u = queue.pop(0)
        k = u.split("#")[0].rstrip("/")
        if k in seen:
            continue
        seen.add(k)
        status, final, headers, text, err = fetch(u)
        if not pages:
            stato, why = classify(status, text, err)
            tech["stato"] = stato
            tech["http"] = status
            tech["motivo"] = why or err or ""
            tech["https"] = final.startswith("https://") if final else tech["https"]
            sc = [v for kk, v in headers.items() if kk.lower() == "set-cookie"]
            tech["cookie_prima_del_consenso"] = [c.split("=")[0] for c in sc][:10]
        if not text:
            continue
        p = parse(text)
        for s in p.scripts + p.iframes:
            for dom, name in TRACKERS.items():
                if dom in s:
                    tech["tracker"].add(name)
            if CMP.search(s):
                tech["cmp"] = True
        if CMP.search(text[:200000]):
            tech["cmp"] = True
        for f in p.iframes:
            tech["iframe"].add(host(f))
        for im in p.imgs:
            m = MARCHI.search(im)
            if m or re.search(r"widiba", im, re.I):
                tech["immagini_marchi"].add(im[:120])
        pages.append({"url": final or u, "titolo": p.title.strip()[:150], "testo": p.result()[:14000]})
        links = []
        for l in p.links:
            l = urllib.parse.urljoin(final or u, l)
            if host(l) == base and not re.search(r"\.(pdf|jpg|jpeg|png|gif|zip|docx?)$", l, re.I) and l.split("#")[0].rstrip("/") not in seen:
                links.append(l)
        links.sort(key=lambda x: 0 if PRIORITA.search(x) else 1)
        queue.extend(links[:30])
    for k in ("tracker", "iframe", "immagini_marchi"):
        tech[k] = sorted(tech[k])
    return pages, tech


CHALLENGE = re.compile(r"(attendi che la tua richiesta|un momento, per favore|checking your browser|verify you are human|just a moment|verifica che tu sia umano|ddos protection|sgcaptcha|cf-chl)", re.I)
CHROME_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def crawl_browser(url, max_pages=8):
    """Legge il sito con un browser vero (Chromium headless): esegue JavaScript, segue i redirect
    e lascia completare le pagine d'attesa automatiche. Non interagisce con captcha o controlli umani."""
    from playwright.sync_api import sync_playwright
    pages, seen, queue, reqs = [], set(), [href(url)], set()
    tech = {"https": href(url).startswith("https://"), "cookie_prima_del_consenso": [], "tracker": set(), "cmp": False,
            "iframe": set(), "immagini_marchi": set(), "lettura": "browser"}
    base = None
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
        ctx = b.new_context(locale="it-IT", user_agent=CHROME_UA, viewport={"width": 1366, "height": 900})
        pg = ctx.new_page()
        pg.on("request", lambda r: reqs.add(r.url))
        while queue and len(pages) < max_pages:
            u = queue.pop(0)
            k = u.split("#")[0].rstrip("/")
            if k in seen:
                continue
            seen.add(k)
            try:
                resp = pg.goto(u, wait_until="domcontentloaded", timeout=35000)
                try:
                    pg.wait_for_load_state("networkidle", timeout=12000)
                except Exception:
                    pass
                text = pg.inner_text("body") if pg.query_selector("body") else ""
                for _ in range(5):  # pagine d'attesa che si risolvono da sole
                    if CHALLENGE.search(text[:3000]) and len(text) < 2500:
                        pg.wait_for_timeout(5000)
                        try:
                            pg.wait_for_load_state("networkidle", timeout=8000)
                        except Exception:
                            pass
                        text = pg.inner_text("body") if pg.query_selector("body") else ""
                    else:
                        break
                html = pg.content()
            except Exception as e:
                if not pages:
                    tech.update({"stato": "offline", "http": 0, "motivo": str(e)[:200]})
                    break
                continue
            final = pg.url
            if not pages:
                status = resp.status if resp else 0
                base = host(final)
                stato, why = classify(status, html, None)
                if CHALLENGE.search(text[:3000]) and len(text) < 2500:
                    stato, why = "bloccato", "il sito mostra una verifica anti-bot che non si completa da sola"
                tech.update({"stato": stato, "http": status, "motivo": why or "", "https": final.startswith("https://"), "url_finale": final})
                tech["cookie_prima_del_consenso"] = sorted({c["name"] for c in ctx.cookies()})[:15]
                if stato in ("manutenzione", "offline", "bloccato"):
                    pages.append({"url": final, "titolo": pg.title()[:150], "testo": text[:3000]})
                    break
            p = parse(html)
            if CMP.search(html[:300000]):
                tech["cmp"] = True
            for f in p.iframes:
                tech["iframe"].add(host(f))
            for im in p.imgs:
                if MARCHI.search(im) or re.search(r"widiba", im, re.I):
                    tech["immagini_marchi"].add(im[:120])
            pages.append({"url": final, "titolo": (pg.title() or "")[:150], "testo": text[:14000]})
            try:
                links = pg.eval_on_selector_all("a[href]", "els => els.map(e => e.href)")
            except Exception:
                links = []
            nxt = []
            for l in links:
                if host(l) == base and l.startswith("http") and not re.search(r"\.(pdf|jpg|jpeg|png|gif|zip|docx?)$", l, re.I) \
                        and l.split("#")[0].rstrip("/") not in seen:
                    nxt.append(l.split("#")[0])
            nxt = list(dict.fromkeys(nxt))
            nxt.sort(key=lambda x: 0 if PRIORITA.search(x) else 1)
            queue.extend(nxt[:30])
        b.close()
    for r in reqs:
        for dom, name in TRACKERS.items():
            if dom in r:
                tech["tracker"].add(name)
        if CMP.search(r):
            tech["cmp"] = True
    for k in ("tracker", "iframe", "immagini_marchi"):
        tech[k] = sorted(tech[k])
    return pages, tech


def leggi_sito(url):
    try:
        return crawl_browser(url)
    except ImportError:
        return crawl(url)
    except Exception as e:
        print("  Browser non riuscito, provo la lettura semplice:", str(e)[:150], flush=True)
        return crawl(url)


def ask_claude(site, cf, pages, tech, checklist):
    items = []
    for a in checklist["aree"]:
        for i in a["it"]:
            items.append(f'{i["id"]}{" [BLOCCANTE]" if i.get("b") else ""}{" [SE APPLICABILE]" if i.get("c") else ""}: {i["t"]} (fonte: {i["s"]}){" — cosa guardare: " + i["h"] if i.get("h") else ""}')
    corpo = "\n\n".join(f'### {p["url"]} — {p["titolo"]}\n{p["testo"]}' for p in pages)[:90000]
    system = ("Sei un analista di Compliance di Banca Widiba. Valuti i siti personali autofinanziati dei consulenti finanziari "
              "abilitati all'offerta fuori sede rispetto alla checklist interna. Sei rigoroso ma equo: segnali come 'no' solo ciò che "
              "trovi nel testo o nei segnali tecnici, 'parz' quando è presente ma incompleto, 'na' quando il requisito non si applica "
              "o non è verificabile dal sito (es. autorizzazione interna A1). I requisiti scritti come divieto (es. 'non usati senza autorizzazione', 'nessun logo', 'niente rendimenti') "
              "sono rispettati quando la cosa vietata non compare: in quel caso rispondi 'si', non 'no' né 'na' (es. C1: se il logo Widiba non c'è, 'si'; C3: se il sito si distingue da quello della Banca, 'si'). Ogni nota è breve, in italiano, e cita pagina e frase come evidenza. "
              "Ricorda le regole Widiba: sul sito sono ammessi solo profilo/CV/presentazione e notizie finanziarie con fonte; vietati asset allocation "
              "e rendimenti, proposte di consulenza o collocamento, liste di operazioni, sollecitazione del risparmio, commenti sulla Banca o su altri "
              "intermediari/emittenti, loghi di altri intermediari o emittenti, logo Widiba senza autorizzazione. La dicitura di rischio da sola non neutralizza un claim che suggerisce risultati certi: "
              "per ogni claim critico proponi un testo sostitutivo. Un target professionale (es. avvocati) è ammesso come posizionamento, "
              "ma l'adeguatezza non può discendere dall'appartenenza professionale. Una pagina 'IVASS e reclami' non prova l'iscrizione al RUI.")
    user = f"""Consulente: {cf.get('nome')} · {cf.get('ruolo','')} · matricola RUI {cf.get('rui') or 'n.d.'} · Banca Widiba
Sito: {href(site['url'])}
Dominio presente nel RUI IVASS: {'sì' if site.get('inRui') else 'no'}

SEGNALI TECNICI (raccolti automaticamente)
{json.dumps(tech, ensure_ascii=False)}

CHECKLIST
{chr(10).join(items)}

CONTENUTO DEL SITO ({len(pages)} pagine lette)
{corpo}

Rispondi SOLO con un oggetto JSON, senza testo prima o dopo, in questo formato:
{{"risposte":{{"A1":{{"v":"si|parz|no|na","note":"…","ev":"pagina e frase"}}, … un elemento per OGNI ID della checklist …}},
 "rilievi":[{{"req":"ID","sez":"pagina o sezione","testo":"testo esatto rilevato","rischio":"alto|medio|basso","tipo":"obbligatoria|miglioramento","sost":"testo sostitutivo proposto","funz":"Comunicazione Rete|Compliance|Legale|Brand e Customer Experience|Tutela Privacy","ev":"URL della pagina"}}, … uno per ogni 'no' o 'parz' …],
 "sintesi":"valutazione complessiva in 2-4 frasi, distinguendo rilievi certi da quelli da approfondire",
 "richieste":"interventi da chiedere al consulente, uno per riga che inizia con •"}}"""
    # Sonnet 5.5 ragiona di default (adaptive thinking) e il ragionamento consuma max_tokens:
    # lo spegniamo ("between_tools" = risponde senza pensare prima) e teniamo l'effort basso.
    payload = {"model": MODEL, "max_tokens": 24000, "system": system, "messages": [{"role": "user", "content": user}],
               "thinking": {"type": "between_tools"}, "output_config": {"effort": "medium"}}
    last = ""
    for t in range(4):
        req = urllib.request.Request(API, data=json.dumps(payload).encode(), headers={"x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                j = json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            det = e.read().decode(errors="replace")[:400]
            if e.code == 400 and ("thinking" in det or "effort" in det or "output_config" in det) and ("thinking" in payload or "output_config" in payload):
                print("  Parametri non accettati dal modello, riprovo senza:", det[:150], flush=True)
                payload.pop("thinking", None)
                payload.pop("output_config", None)
                continue
            if e.code in (429, 500, 502, 503, 529) and t < 3:
                print(f"  API {e.code}, nuovo tentativo tra {20 * (t + 1)}s", flush=True)
                time.sleep(20 * (t + 1))
                continue
            raise RuntimeError(f"API Claude {e.code}: {det}")
        txt = "".join(c.get("text", "") for c in j.get("content", []) if c.get("type") == "text")
        res = parse_json(txt)
        if res is not None and isinstance(res, dict):
            return res, j.get("usage", {})
        last = f"stop_reason={j.get('stop_reason')} tipi={[c.get('type') for c in j.get('content', [])]} testo={txt[:200]!r}"
        print("  Risposta non leggibile come JSON:", last, flush=True)
        if j.get("stop_reason") == "max_tokens":
            payload["max_tokens"] = 48000
            payload["thinking"] = {"type": "between_tools"}
            payload["output_config"] = {"effort": "low"}
        if t >= 1:
            break
    raise RuntimeError("Risposta di Claude non leggibile: " + last)


def parse_json(txt):
    t = re.sub(r"```(?:json)?", "", txt or "")
    i, k = t.find("{"), t.rfind("}")
    if i < 0 or k < i:
        return None
    frag = t[i:k + 1]
    for cand in (frag, re.sub(r",\s*([}\]])", r"\1", frag)):
        try:
            return json.loads(cand)
        except json.JSONDecodeError:
            pass
    return None


def git_push(msg):
    """Salva subito i risultati del sito, così il tool li vede man mano."""
    import subprocess
    run = lambda *a: subprocess.run(a, capture_output=True, text=True)
    run("git", "add", "siti_cf/verifiche")
    if run("git", "diff", "--cached", "--quiet").returncode == 0:
        return
    run("git", "commit", "-m", msg)
    for _ in range(3):
        run("git", "pull", "--rebase", "--autostash")
        if run("git", "push").returncode == 0:
            return
        time.sleep(5)
    print("  Push non riuscito: i risultati verranno salvati alla fine", flush=True)


def main():
    if not KEY:
        raise SystemExit("Manca il secret ANTHROPIC_API_KEY nella repo")
    arch = load_json("archivio.json")
    checklist = load_json("checklist.json")
    cfx = {c["id"]: c for c in arch["cf"]}
    req = (os.environ.get("SITI") or "da_fare").strip()
    per = periodo(time.strftime("%Y-%m-%d"))
    if req == "da_fare":
        ids = [s["id"] for s in arch["siti"] if s["tipo"] == "auto" and cfx.get(s["cf"], {}).get("attivo")
               and not any(v.get("periodo") == per and v.get("stato") == "conclusa" for v in s.get("verifiche", []))]
    else:
        ids = [x.strip() for x in req.split(",") if x.strip()]
    index = load_json("verifiche/index.json", {}) or {}
    errori = []
    print(f"Siti da verificare: {len(ids)}", flush=True)
    sx = {s["id"]: s for s in arch["siti"]}
    for sid in ids:
        s = sx.get(sid)
        if not s:
            msg = "Sito non ancora salvato nell'archivio su GitHub: premi Salva nel tool e rilancia la verifica"
            print("  ✗", sid, msg, flush=True)
            errori.append(f"{sid}: {msg}")
            index[sid] = {"at": now(), "url": sid, "errore": msg}
            save_json("verifiche/index.json", index)
            git_push(f"Siti CF: {sid} non trovato")
            continue
        cf = cfx.get(s["cf"], {})
        print("Verifico", s["url"], "·", cf.get("nome"), flush=True)
        try:
            pages, tech = leggi_sito(s["url"])
        except Exception as e:
            pages, tech = [], {"stato": "offline", "motivo": f"errore di lettura: {e}"}
        st = tech.get("stato")
        finale = tech.get("url_finale") or (pages[0]["url"] if pages else "")
        if finale and re.search(r"widiba\.it", host(finale), re.I) and not re.search(r"widiba\.it", s["url"], re.I):
            print("  → rimanda al minisito Widiba:", finale, flush=True)
            index[sid] = {"at": now(), "url": s["url"], "redirWidiba": finale}
            save_json("verifiche/index.json", index)
            git_push(f"Siti CF: {host(s['url'])} rimanda a Widiba")
            continue
        if not pages or st in ("manutenzione", "offline", "bloccato"):
            msg = {"manutenzione": "Sito in manutenzione o quasi vuoto", "bloccato": "Sito protetto da una verifica anti-bot",
                   "offline": "Sito non raggiungibile"}.get(st, "Sito non leggibile")
            motivo = f"{msg}: verifica automatica non possibile, controllalo a mano o con Copilot" + (f" ({tech.get('motivo')})" if tech.get("motivo") else "")
            print("  ✗", motivo, flush=True)
            index[sid] = {"at": now(), "url": s["url"], "errore": motivo[:300], "stato": st}
            save_json("verifiche/index.json", index)
            git_push(f"Siti CF: {host(s['url'])} non leggibile")
            continue
        else:
            try:
                res, usage = ask_claude(s, cf, pages, tech, checklist)
                valide = [a for a in (res.get("risposte") or {}).values() if isinstance(a, dict) and a.get("v") in ("si", "parz", "no")]
                if len(valide) < 10:
                    raise RuntimeError("Claude non ha trovato contenuti sufficienti per valutare il sito: " + (res.get("sintesi") or "")[:200])
            except Exception as e:
                print("  ✗", e, flush=True)
                errori.append(f'{s["url"]}: {e}')
                index[sid] = {"at": now(), "url": s["url"], "errore": str(e)[:300]}
                save_json("verifiche/index.json", index)
                git_push(f"Siti CF: verifica non riuscita {host(s['url'])}")
                continue
        at = now()
        out = {"siteId": sid, "url": s["url"], "at": at, "modello": MODEL, "checklist": checklist.get("versione"), "pagine": [p["url"] for p in pages],
               "tecnico": tech, "risposte": res.get("risposte", {}), "rilievi": res.get("rilievi", []), "sintesi": res.get("sintesi", ""), "richieste": res.get("richieste", ""), "uso": usage}
        save_json(f"verifiche/{sid}.json", out)
        index[sid] = {"at": at, "file": f"{sid}.json", "url": s["url"]}
        save_json("verifiche/index.json", index)
        print("  ✓ esito salvato", flush=True)
        git_push(f"Siti CF: verifica {host(s['url'])}")
        time.sleep(2)
    print(f"Verifiche completate: {len(ids) - len(errori)} su {len(ids)}", flush=True)
    if errori:
        print("Non riuscite:\n" + "\n".join(errori), flush=True)
        if len(errori) == len(ids):
            raise SystemExit(1)


if __name__ == "__main__":
    main()
