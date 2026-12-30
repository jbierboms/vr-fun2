# Riesen & Wichtel

Neun asymmetrische Minispiele für den Browser: Eine Person spielt in VR, bis zu vier am PC oder Handy. Die Spieler sind direkt per WebRTC verbunden, ein eigener Server ist nicht nötig.

| Spiel | VR | PC / Handy | Art |
|---|---|---|---|
| Steinblick | Besucher im Museum | Statue, die sich nur ungesehen bewegt | gegeneinander |
| Lebendes Zimmer | Bewohner mit Geistersauger | Geist in den Möbeln | gegeneinander |
| Hand Gottes | zwei riesige Hände | kleiner Held | zusammen |
| Riese gegen Mensch | Riese | Mensch mit Katapulten und Tunneln | gegeneinander |
| Einbruch | Dieb | Hacker | zusammen |
| Dungeon-Master 📱 | Held | Master mit Fallen und Monstern | gegeneinander |
| Wer ist der Mensch? | sucht oder versteckt sich | versteckt sich oder sucht | gegeneinander |
| Zauberduell 📱 | Erzmagier wehrt mit den Händen ab | Magier zeichnen Runen | gegeneinander |
| Nachtfalke 📱 | Einsatzkraft in der Stadt | Drohne mit Wärmebild | zusammen |

📱 = auch am Handy spielbar. Das gilt auch für den Dungeon-Master.

Die Regeln stehen in `docs/spiele/` (Entwürfe, die Umsetzung weicht in Details ab) und vor jeder Runde im Spiel.

## Spielen
1. Seite öffnen, Namen eingeben, Raum erstellen und den Link verschicken.
2. In der Lobby Spiel und VR-Spieler wählen, dann starten.
3. Mit Headset die Seite in dessen Browser öffnen und „VR starten“ drücken. Ohne Headset lässt sich die VR-Rolle mit Maus und Tastatur spielen.

Mit dem Handy: QR-Code in der Lobby scannen. Nach einer Bildschirmsperre verbindet sich das Handy von selbst neu, eine laufende Runde ist für diesen Spieler dann aber vorbei.

Im Headset: linker Stick läuft, rechter Stick dreht, Greiftaste greift, Trigger benutzt. Teleport statt Laufen gibt es in den Optionen.

Nach dem Rollentausch bleibt der Headset-Spieler bei Steinblick, Lebendes Zimmer, Hand Gottes, Riese gegen Mensch und Wer ist der Mensch? in VR und spielt die PC-Rolle mit den Controllern: linker Stick läuft, rechter Stick dreht, Trigger rechts schießt, Greiftaste ist E, A springt, B ist F und Q, X wechselt die Gesten durch, Trigger links rennt oder zoomt. Die PC-Rollen der anderen vier Spiele laufen auf dem Bildschirm, dafür wird VR beendet.

## Entwickeln
```
npm install
npm run dev        # Entwicklungsserver
npm run build      # fertige Seite in dist/
tests/run.sh       # alle Tests, tests/run.sh hand:a nur einer
```
WebXR und Mikrofon brauchen HTTPS (oder localhost). Mit `?local` in der Adresse verbinden sich Tabs desselben Browsers ohne Internet.
`?touch` in der Adresse erzwingt die Handy-Steuerung, auch am PC.
Die Tests brauchen Chromium unter `/usr/bin/chromium-browser` (anderer Pfad: Umgebungsvariable `CHROMIUM`). Der Test `p2p` braucht Internet.

## Veröffentlichen auf GitHub Pages
Auf GitHub unter *Settings → Pages → Source* „GitHub Actions“ wählen. `.github/workflows/pages.yml` baut und veröffentlicht dann bei jedem Push auf `main` oder `master`. Alternativ den Inhalt von `dist/` auf einen beliebigen statischen Webspace legen.

## Verbindung
Die Spieler finden sich über öffentliche Nostr-Relays, danach läuft alles direkt zwischen den Browsern. Lassen die Router keine direkte Verbindung zu, braucht es einen TURN-Server, der die Daten weiterleitet. Zwei Wege:
- **Nur für dich:** im Spiel unter *Optionen → Verbindungshilfe (TURN)* eintragen und testen. Die Daten bleiben im Browser. Bei zwei Spielern reicht es, wenn einer von beiden das tut.
- **Für alle Besucher:** in `public/config.json`:
```json
{
  "turn": [{ "urls": "turn:turn.example.org:3478", "username": "name", "credential": "passwort" }],
  "relays": ["wss://relay.example.org"]
}
```
Beide Angaben sind optional. Die Datei ist öffentlich lesbar, also nur dafür gedachte Zugangsdaten verwenden.

## Modelle und Sounds
Alles wird aus Skripten erzeugt: `npm run assets` baut die Modelle (`tools/build_assets.py`), `npm run sounds` die Geräusche (`tools/build_sounds.py`). Beides braucht Blender 5.2.

## Aufbau
- `src/core/`: Netz, Physik, Eingabe, VR- und PC-Spieler, Audio, Anzeige
- `src/games/`: ein Modul pro Spiel, angemeldet in `index.ts`
- Der VR-Spieler ist die Autorität für Regeln, Zeit und Sieg. Gegen Schummeln ist das nicht abgesichert.
