"""Legge dal RUI pubblico IVASS i collaboratori di sezione E di Banca Widiba e i domini
dichiarati per ciascuno. Scrive siti_cf/rui_widiba.json (solo matricola, nome, livello,
data inizio e domini: niente codice fiscale né dati di nascita)."""
import json, os, time, urllib.request, concurrent.futures as cf
from common import save_json, now, UA

BASE = "https://ruipubblico.ivass.it/inquiry-public-manager/inquiry-public/"
ID_ISCRIZIONE = os.environ.get("RUI_ID_ISCRIZIONE", "665448")   # BANCA WIDIBA SPA · D000495877


def get(path, tries=3):
    for t in range(tries):
        try:
            req = urllib.request.Request(BASE + path, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            if t == tries - 1:
                raise
            time.sleep(2 + 3 * t)


def contatti(x):
    try:
        c = get("ricercaContatti?idAnagrafica=" + str(x["ID_ANAGRAFICA"]))
        d = [k["VALORE"] for k in c if str(k.get("TIPO_CONTATTO")) == "6"]
    except Exception:
        d = None
    return {"m": x["MATRICOLA"], "n": x["NOMINATIVO"], "liv": x.get("LIVELLO"), "ini": x.get("DATA_INIZIO_RAPPORTO"), "d": d}


def main():
    l1 = get(f"collaboratoriAllLivI?idIscrizioneIntermediario={ID_ISCRIZIONE}&sort=MATRICOLA,asc&page=0&size=3000")
    rows = l1.get("content", l1 if isinstance(l1, list) else [])
    try:
        l2 = get(f"collaboratoriAllLivII?idIscrizioneIntermediario={ID_ISCRIZIONE}&sort=MATRICOLA,asc")
        rows += l2 if isinstance(l2, list) else l2.get("content", [])
    except Exception:
        pass
    with cf.ThreadPoolExecutor(max_workers=5) as ex:
        out = list(ex.map(contatti, rows))
    falliti = [o["m"] for o in out if o["d"] is None]
    if len(falliti) > len(out) * 0.05:
        raise SystemExit(f"Troppe letture fallite ({len(falliti)}): file non aggiornato")
    for o in out:
        if o["d"] is None:
            o["d"] = []
    save_json("rui_widiba.json", {"aggiornato": now(), "fonte": "RUI pubblico IVASS (GitHub Actions)", "intermediario": "D000495877", "collaboratori": out, "letture_fallite": falliti})
    print("Collaboratori:", len(out), "· con domini:", sum(1 for o in out if o["d"]), "· letture fallite:", len(falliti))


if __name__ == "__main__":
    main()
