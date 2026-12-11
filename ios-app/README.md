# Nuvio als iPhone-App (mit Apple Health und Apple Watch)

Dieser Ordner macht aus der Web-App eine echte iPhone-App. Die App liest automatisch aus Apple Health:
Schritte, aktive Kalorien, Strecke, Trainingsminuten, Workouts und Puls (letzte 14 Tage, bei jedem Öffnen neu).
Die Apple Watch speichert ihre Daten automatisch in Apple Health, deshalb kommen Watch-Trainings und Puls ohne Extra-App mit.

Technik: [Capacitor 9](https://capacitorjs.com) (packt die Web-App in eine iPhone-App) und
[@capgo/capacitor-health](https://capgo.app/docs/plugins/health/) (kostenloses Plugin für HealthKit).
Die Web-Dateien kommen unverändert aus dem Hauptordner. `health-native.js` übernimmt Apple Health nur in der App.

## Was du brauchst

| Was | Kosten | Wofür |
| --- | --- | --- |
| Apple Developer Program | 99 € pro Jahr | Pflicht für den App Store und für TestFlight |
| Ein Mac mit Xcode **oder** GitHub Actions | Mac: hast du oder nicht. GitHub Actions: kostenlos bei öffentlichem Repo | Die App bauen |
| Datenschutz-Seite | kostenlos | Pflicht für Health-Apps: `https://antonir27.github.io/track-app/datenschutz.html` |

## Weg A: ohne Mac (GitHub Actions baut die App)

1. Bei [developer.apple.com](https://developer.apple.com/programs/enroll/) anmelden (99 €/Jahr). Danach steht deine **Team ID** unter „Membership details“.
2. In [App Store Connect](https://appstoreconnect.apple.com) unter „Benutzer und Zugriff“ → „Integrationen“ → „App Store Connect API“ einen Schlüssel mit Rolle **Admin** erstellen. Notieren: **Key ID**, **Issuer ID**, die **.p8-Datei** herunterladen (geht nur einmal).
3. In App Store Connect unter „Apps“ → „+“ eine neue App anlegen: Plattform iOS, Name „Nuvio“ (muss im App Store frei sein, sonst z. B. „Nuvio Fitness“), Sprache Deutsch, Bundle-ID **io.github.antonir27.trackapp** (falls sie nicht in der Liste steht: in developer.apple.com unter „Identifiers“ anlegen und dort **HealthKit** anhaken).
4. Im GitHub-Repo unter Settings → Secrets and variables → Actions vier Secrets anlegen:
   `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (kompletter Text der .p8-Datei).
5. Im Repo unter Actions → „iPhone-App“ → „Run workflow“ → Haken bei „testflight“ → starten. Nach ca. 15 Minuten ist die App in App Store Connect unter TestFlight.
6. Auf dem iPhone die App **TestFlight** installieren, dich selbst als Tester eintragen, App installieren und testen. Beim ersten Start fragt sie nach Apple-Health-Zugriff.

## Weg B: mit Mac

```bash
cd ios-app
npm install
npm run sync      # kopiert die Web-App in die iPhone-App
npm run open      # öffnet Xcode
```

In Xcode: links „App“ wählen → „Signing & Capabilities“ → dein Team wählen. HealthKit ist schon eingetragen
(falls nicht: „+ Capability“ → HealthKit). iPhone per Kabel anschließen, oben auswählen, ▶ drücken.
Für den App Store: Menü Product → Archive → Distribute App → App Store Connect.

## In den App Store bringen (nach dem Testen)

In App Store Connect bei deiner App ausfüllen und „Zur Prüfung einreichen“:
- Beschreibung, Stichwörter, Kategorie „Gesundheit und Fitness“, Preis **gratis**
- Screenshots vom iPhone (6,9 Zoll, z. B. iPhone 16 Pro Max-Größe)
- Datenschutz-URL: `https://antonir27.github.io/track-app/datenschutz.html`
- App-Datenschutz-Fragebogen: „Gesundheit & Fitness“-Daten werden **nicht gesammelt** (bleiben auf dem Gerät)
- Hinweis für die Prüfer: „Die App liest Schritte, aktive Energie, Strecke und Workouts aus HealthKit, um den Kalorienbedarf zu berechnen. Alle Daten bleiben lokal.“

Die Prüfung dauert meist 1 bis 3 Tage.

## Wenn du die Web-App änderst

Änderungen im Hauptordner landen erst mit einem neuen Bau in der iPhone-App (Weg A: Workflow erneut starten,
Weg B: `npm run sync` und neu bauen). Für den App Store jedes Mal die Version erhöhen (Xcode: „Version“).
