# Siti CF · IVASS — come si installa

Tool di Comunicazione Rete per tenere traccia dei siti dei consulenti (minisiti widiba.it e siti
autofinanziati), degli stati IVASS e delle verifiche semestrali. Versione 1.0 · 21/12/2026.

## 1. Copia i file nella repo (GitHub Desktop)
Copia il contenuto di questo pacchetto nella cartella della repo `senturu/Widiba`
(Downloads/progetti widiba), mantenendo le cartelle:

- `Siti_CF.html` → nella radice, accanto agli altri tool
- `siti_cf/` → archivio (`archivio.json`), checklist, risultati delle automazioni
- `scripts/siti_cf/` → script delle automazioni
- `.github/workflows/` → tre automazioni (la cartella `.github` è nascosta sul Mac: Cmd+Maiusc+.)

Poi in GitHub Desktop: Commit → Push. Il tool è su https://senturu.github.io/Widiba/Siti_CF.html

## 2. Token per salvare
Il tool usa lo stesso token dei converter (Impostazioni → Archivio su GitHub). Per salvare servono
i permessi **Contents: Read and write**; per avviare le verifiche automatiche anche **Actions: Read and write**.
Senza token il tool è in sola lettura: si può lavorare su un file (Scarica / Apri archivio, es. su OneDrive).

## 3. Verifica automatica con Claude (facoltativa)
Su GitHub: repo → Settings → Secrets and variables → Actions:
- New repository secret `ANTHROPIC_API_KEY` = chiave API da console.anthropic.com (account con fatturazione, separato dal piano Claude)
- (facoltativo) variable `CLAUDE_MODEL` per cambiare modello (predefinito: claude-sonnet-5-5)

Senza chiave tutto il resto funziona; per la verifica si usa il ponte Copilot o la compilazione a mano.

## 4. Cosa fanno le automazioni
- **Siti CF · controllo online** (ogni lunedì): apre tutti i siti e scrive `siti_cf/stato_siti.json`
  (online / manutenzione / non raggiungibile).
- **Siti CF · lettura RUI IVASS** (ogni lunedì): legge dal RUI pubblico i collaboratori Widiba e i loro
  domini → `siti_cf/rui_widiba.json`. Solo matricola, nome e domini.
- **Siti CF · verifica di conformità** (su richiesta dal tool): legge i siti autofinanziati e propone le
  risposte alla checklist → `siti_cf/verifiche/`. Le risposte vanno sempre riviste e confermate nel tool.

All'apertura il tool legge questi file e aggiorna da solo gli stati IVASS (es. comunicato → nel RUI;
nel RUI → cancellato da IVASS; cancellato e di nuovo online → da ricomunicare), registrandolo nello storico.

## Attenzione
La repo è pubblica: tutto quello che c'è in `siti_cf/` (stati IVASS, esiti delle verifiche, note) è
visibile a chiunque abbia l'indirizzo. Non scrivere nelle note dati personali o valutazioni riservate.
