# Anmeldung einrichten (E-Mail, Google, Apple)

Die App ist fertig vorbereitet. Damit die Anmeldung funktioniert, braucht sie einen kostenlosen Server-Dienst: **Supabase**.
Solange das nicht eingerichtet ist, läuft Nuvio wie bisher nur auf dem Gerät.

## 1. Supabase-Konto und Projekt (kostenlos, ca. 5 Minuten)

1. Auf https://supabase.com gehen und **Start your project** tippen. Mit GitHub oder E-Mail anmelden.
2. **New project** wählen.
   - Name: `nuvio`
   - Database Password: ein sicheres Passwort ausdenken (aufschreiben, wird selten gebraucht)
   - Region: **Central EU (Frankfurt)** (wichtig für den Datenschutz)
   - Plan: **Free**
3. Warten, bis das Projekt fertig ist (1 bis 2 Minuten).

## 2. Tabelle anlegen (einmal kopieren und einfügen)

1. Links **SQL Editor** öffnen, dann **New query**.
2. Den ganzen Inhalt der Datei `supabase/setup.sql` aus dem Projekt hineinkopieren.
3. **Run** tippen. Es sollte „Success“ erscheinen.

## 3. Adresse der App eintragen

1. Links **Authentication**, dann **URL Configuration**.
2. **Site URL**: `https://antonir27.github.io/track-app/`
3. Bei **Redirect URLs** hinzufügen: `https://antonir27.github.io/track-app/**`

## 4. Die zwei Werte an Claude geben

Links **Project Settings**, dann **API** (bzw. **Data API** und **API Keys**):

- **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
- **anon public** Key (langer Text, beginnt meist mit `eyJ` oder `sb_publishable_`)

Diese beiden Werte sind für die App gedacht und dürfen öffentlich sein.
**Niemals** den `service_role`- oder `secret`-Key weitergeben.

Danach trägt Claude die Werte in `cloud-config.js` ein, und die Anmeldung mit E-Mail ist sofort aktiv.

## 5. E-Mails (Bestätigung, Passwort vergessen)

Der eingebaute Mail-Versand von Supabase schickt nur an die eigene E-Mail (Team) und höchstens 2 Mails pro Stunde.
Darum am Anfang: Authentication, Sign In / Providers, Email, **Confirm email ausschalten**. Dann ist man nach dem Registrieren sofort angemeldet.
Für viele Nutzer später einen kostenlosen Mail-Dienst verbinden (z. B. Resend, 3.000 Mails im Monat gratis):
Authentication, Emails, SMTP Settings.

## 6. Google-Anmeldung (kostenlos, ca. 10 Minuten)

1. https://console.cloud.google.com öffnen, mit dem Google-Konto anmelden, neues Projekt `Nuvio` anlegen.
2. **APIs & Services**, **OAuth consent screen**: App-Name `Nuvio`, deine E-Mail, Typ **External**, speichern.
3. **Credentials**, **Create credentials**, **OAuth client ID**, Typ **Web application**.
   - Authorized JavaScript origins: `https://antonir27.github.io`
   - Authorized redirect URIs: die Callback-Adresse, die Supabase unter Authentication, Sign In / Providers, Google anzeigt
     (sieht aus wie `https://abcdefgh.supabase.co/auth/v1/callback`)
4. **Client ID** und **Client Secret** in Supabase bei Google eintragen und Google einschalten.
5. Claude Bescheid geben, dann wird der Google-Knopf in der App eingeschaltet.

## 7. Apple-Anmeldung (kostet Geld)

Für „Mit Apple anmelden“ braucht man eine **Mitgliedschaft im Apple Developer Program: 99 US-Dollar (in Deutschland 99 Euro) pro Jahr**.
Die braucht man aber sowieso, sobald Nuvio als echte iPhone-App in den App Store soll.
Wenn du sie hast: In Supabase unter Providers, Apple steht genau, was zu tun ist (Services ID, Schlüssel-Datei).
Wichtig: Apple verlangt, dass der geheime Schlüssel alle 6 Monate erneuert wird.

## Was die App macht

- Anmeldung ist freiwillig. Ohne Konto bleibt alles wie bisher.
- Beim ersten Anmelden werden die Daten vom Gerät ins Konto übernommen. Hat das Konto schon Daten (z. B. vom Handy), werden beide zusammengeführt. Vorher wird eine Sicherung gemacht.
- Danach gleicht die App automatisch ab: beim Öffnen, nach jeder Änderung und alle 2 Minuten.
- Fortschrittsfotos bleiben nur auf dem Gerät (zu groß für den kostenlosen Speicher).
- In der App unter Mehr, Konto und Geräte: Abmelden, Abmelden und Gerät leeren, Konto komplett löschen.
- Kostenloser Plan von Supabase: bis 50.000 Nutzer im Monat und 500 MB Daten. Wenn eine Woche lang niemand die App nutzt, pausiert Supabase das Projekt; im Supabase-Dashboard kann man es mit einem Klick wieder starten.
