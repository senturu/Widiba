# Beat Duel

Segnapunti e timer per sfide musicali a squadre, con un telefono solo o con uno per squadra.

## Metterlo online con GitHub Pages

Se il repository ha già un altro sito, carica la cartella `beat-duel` intera: l'indirizzo finirà con `/beat-duel/`. Altrimenti:

1. Crea un repository pubblico su GitHub, per esempio `beat-duel`.
2. Con **Add file > Upload files** carica tutti i file di questa cartella, senza la cartella stessa. Non ci sono sottocartelle, quindi si fa anche dal telefono.
3. Vai in **Settings > Pages**, scegli **Deploy from a branch**, poi `main` e `/ (root)`, e salva.
4. Dopo un paio di minuti l'app è su `https://TUO-NOME.github.io/beat-duel/`.

## Icona sulla schermata Home

- **iPhone:** apri l'indirizzo in Safari, poi Condividi > Aggiungi alla schermata Home.
- **Android:** apri in Chrome, menu ⋮ > Aggiungi a schermata Home.

## Come funzionano i due telefoni

Chi crea la partita riceve un codice di 6 caratteri, un QR e un link. L'altra squadra chiede di entrare e chi ha creato accetta o rifiuta.

Non serve un server tuo: i messaggi passano insieme da due broker MQTT pubblici (EMQX e HiveMQ) e da tre relay Nostr pubblici sulla porta 443, che funzionano anche dove una VPN blocca le altre porte. Sono cifrati con una chiave ricavata dal codice. Sono servizi gratuiti senza garanzia di continuità. Per usarne altri, cambia le liste `BROKERS` e `RELAYS` in `net.js`.

## Librerie incluse

MQTT.js, qrcode-generator e noble-curves (licenza MIT); font Bebas Neue e Montserrat (SIL Open Font License).
