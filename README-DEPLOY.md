# Úszás beosztás PWA – telepítési útmutató (GitHub Pages)

Ez az útmutató lépésről lépésre végigvezet azon, hogyan tedd élesbe az
alkalmazást. Nem kell programoznod, csak a leírt lépéseket kell követned.

Két nagyobb rész van:
- **A) Google Cloud beállítás** – hogy az app hozzáférhessen a Sheethez és a Naptárhoz
- **B) GitHub Pages beállítás** – hogy az app kapjon egy valódi webcímet

---

## A) Google Cloud beállítás

### A1. Projekt létrehozása

1. Nyisd meg: https://console.cloud.google.com/
2. A tetején kattints a projekt-választóra → **Új projekt**.
3. Adj neki egy nevet, pl. `uszas-beosztas`, majd **Létrehozás**.
4. Győződj meg róla, hogy a most létrehozott projekt van kiválasztva a tetején.

### A2. Szükséges API-k engedélyezése

1. Bal oldali menü → **API-k és szolgáltatások → Engedélyezett API-k és szolgáltatások**.
2. **+ API-K ÉS SZOLGÁLTATÁSOK ENGEDÉLYEZÉSE**.
3. Keresd meg és engedélyezd egyenként:
   - **Google Sheets API**
   - **Google Calendar API**

### A3. OAuth consent screen (hozzájárulási képernyő) beállítása

1. Bal oldali menü → **API-k és szolgáltatások → OAuth consent screen**.
2. Felhasználó típusa: **Külső (External)** → Létrehozás.
3. Töltsd ki a kötelező mezőket (app neve pl. "Úszás beosztás", saját e-mail
   cím a támogatói és fejlesztői mezőkben).
4. A "Scopes" lépésnél nem kell semmit hozzáadni, mehetsz tovább (Save and continue).
5. A **"Test users"** lépésnél add hozzá **mind az 5 családtag Gmail címét**:
   - heni.adam2000@gmail.com
   - bernadett.adam.1997@gmail.com
   - fuleandris@gmail.com
   - kallai.kata.sara22@gmail.com
   - takacsdanny@gmail.com

   > ⚠️ **Ez a lépés kritikus!** Amíg az alkalmazás "Testing" (tesztelési)
   > állapotban van (ami egy családi appnál teljesen normális, nem kell
   > "élesíteni" / Google-lel hitelesíttetni), **csak** az itt felsorolt
   > e-mail címekkel lehet bejelentkezni az appba. Ha valakit kifelejtesz,
   > ő nem fog tudni bejelentkezni.

6. Mentsd el (Save and continue) a végéig.

### A4. OAuth Client ID létrehozása

1. Bal oldali menü → **API-k és szolgáltatások → Hitelesítő adatok (Credentials)**.
2. **+ HITELESÍTŐ ADATOK LÉTREHOZÁSA → OAuth client ID**.
3. Alkalmazás típusa: **Webalkalmazás (Web application)**.
4. Név: pl. `Uszas PWA`.
5. **Authorized JavaScript origins** (Engedélyezett JavaScript-eredetek) –
   ide írd be a GitHub Pages címedet (lásd B) rész), formátum:
   ```
   https://FELHASZNALONEVED.github.io
   ```
   *(Csak a domain, elérési út nélkül! A `FELHASZNALONEVED` helyére a saját
   GitHub felhasználóneved kerül.)*
6. **Létrehozás.** Megjelenik a **Client ID** – ezt másold ki, ez kell a
   `config.js` fájlba.

### A5. A közös táblázat megosztása

Győződj meg róla, hogy a Google Sheet (amit eddig is használtatok) meg van
osztva **szerkesztői** joggal mindenkivel, aki használni fogja az appot
(ugyanúgy, ahogy eddig, az Apps Script-es verzióhoz is meg volt osztva).

Jegyezd fel a táblázat azonosítóját is – ez az URL-jéből olvasható ki:
```
https://docs.google.com/spreadsheets/d/EZ_A_RESZ_A_SPREADSHEET_ID/edit
```

---

## B) GitHub Pages beállítás

### B1. Repository létrehozása

1. Nyisd meg: https://github.com/new
2. Repository név: pl. `uszas-beosztas`.
3. Állítsd **Public**-ra (a GitHub Pages ingyenes verziója publikus
   repóhoz működik).
4. **Create repository.**

### B2. Fájlok feltöltése

1. A most létrehozott repó oldalán kattints: **Add file → Upload files**.
2. Húzd be (vagy tallózd be) **az összes mellékelt fájlt és mappát**:
   - `index.html`
   - `app.js`
   - `styles.css`
   - `config.js`
   - `manifest.json`
   - `service-worker.js`
   - `icons/` mappa (benne: `icon-192.png`, `icon-512.png`)
3. **Mielőtt feltöltöd**, nyisd meg és szerkeszd a `config.js` fájlt (akár
   a saját géped fájlkezelőjében, egy egyszerű szövegszerkesztővel, pl.
   Jegyzettömb), és írd be:
   - `CLIENT_ID` → az A4. lépésben kapott Client ID
   - `SPREADSHEET_ID` → az A5. lépésben feljegyzett táblázat-azonosító
   - (a `SHEET_NAME`-t hagyd `"Beosztás"`-on, ha a munkalapod így hívják)
4. Commit üzenet, pl. "Első feltöltés", majd **Commit changes**.

### B3. GitHub Pages bekapcsolása

1. A repó tetején: **Settings** fül.
2. Bal oldali menü: **Pages**.
3. **Branch**: válaszd a `main`-t, mappa: `/ (root)`, majd **Save**.
4. Várj kb. 1-2 percet, majd frissítsd az oldalt – megjelenik egy zöld
   doboz ezzel a szöveggel: *"Your site is live at
   `https://FELHASZNALONEVED.github.io/uszas-beosztas/`"*.

> Ha ez az URL **nem** egyezik pontosan azzal, amit az A4. lépésben az
> Authorized JavaScript origins mezőbe írtál (a domain rész, elérési út
> nélkül), menj vissza az A4. lépéshez és javítsd ki.

---

## C) Tesztelés

**Fontos viselkedésbeli tudnivaló:** a mentés és a naptárba tétel **két
külön lépés**:
- A form **"Mentés"** gombja csak elmenti az adatokat a közös táblázatba
  (időpont, helyszín, ki ér rá, megjegyzés) — **nem** ír automatikusan
  senki naptárába.
- A kártyán található **"📅 Naptárba teszem"** gomb az, ami ténylegesen
  létrehozza/frissíti az eseményt a **Te saját** Google Naptáradban. Ezt
  mindenki maga, tudatosan dönti el és kattintja meg — pl. csak akkor,
  ha már biztos, hogy megvan mindenki, aki ráér.
- Ha már szinkronizáltad, a gomb "🔄 Frissítés"-re vált, és ugyanazt az
  eseményt frissíti (nem hoz létre duplikátumot).

1. Telefonon vagy számítógépen nyisd meg a fenti webcímet.
2. Kattints a **"Bejelentkezés Google fiókkal"** gombra.
3. Jelentkezz be **azzal a Gmail-fiókkal**, amit az A3. lépésben test
   userként hozzáadtál.
4. Első alkalommal a Google figyelmeztetést mutathat, hogy *"Google nem
   ellenőrizte ezt az alkalmazást"* – ez **normális** egy saját, családi
   használatra szánt appnál. Kattints: **Speciális → Ugrás a
   [projektneved] oldalra (nem biztonságos)** → engedélyezd a
   hozzáféréseket (Sheets, Naptár).
5. Ezután be kell töltődnie a beosztás listájának.
6. Próbálj felvenni egy új alkalmat, és ellenőrizd, hogy megjelenik-e a
   saját Google Naptáradban.

### Telepítés a telefon kezdőképernyőjére

- **Androidon (Chrome):** a böngésző menüjéből **"Telepítés"** vagy
  **"Hozzáadás a kezdőképernyőhöz"**.
- **iPhone-on (Safari):** Megosztás gomb → **"Hozzáadás a
  kezdőképernyőhöz"**.

---

## D) Gyakori problémák

| Probléma | Megoldás |
|---|---|
| "redirect_uri_mismatch" vagy "origin_mismatch" hiba bejelentkezéskor | Ellenőrizd, hogy az A4. lépésben megadott JavaScript origin **pontosan** egyezik-e a GitHub Pages domainjével (https, nincs a végén `/`). |
| "Access blocked: this app's request is invalid" | Az OAuth consent screen nincs megfelelően kitöltve, vagy hiányzik a test user hozzáadása. |
| Egy családtag nem tud bejelentkezni | Ellenőrizd, hogy az ő e-mail címe szerepel-e a Test users listában (A3. lépés). |
| iPhone-on a kezdőképernyőre telepített app-ban a bejelentkezés nem működik / beragad | Ez ismert korlátja az iOS "hozzáadás a kezdőképernyőhöz" funkciónak (elkülönített böngészőmotort használ). Próbáld meg Safariban közvetlenül (nem telepített módban) bejelentkezni először, utána telepítsd az appot. |
| Egy hét után újra be kell jelentkezni | Amíg az OAuth app "Testing" állapotban van, ez a Google szabálya, nem hiba. Ha ez zavaró, az OAuth consent screen-en publikálható "In production" állapotba az app (ehhez nem kell hivatalos Google-ellenőrzés, ha nem "sensitive" scope-ot használsz nyilvánosan – de mivel Calendar/Sheets "sensitive" scope, az ellenőrzés elkerülése végett egyszerűbb a Testing módot használni, és elfogadni a heti újra-bejelentkezést). |
| A dátum/idő rosszul jelenik meg | Ellenőrizd, hogy a Google Sheet táblázat időzónája (Fájl → Beállítások) **Europe/Budapest**-re van-e állítva. |

---

## E) Amit a jövőben magad is módosíthatsz, kód nélkül

A `config.js` fájlban bármikor átírhatod (majd újra feltöltheted GitHubra):
- az emlékeztető idejét (`REMINDER_MINUTES`),
- a megengedett minimum/maximum időtartamot,
- a résztvevők neveit / e-mail címeit (`PARTICIPANTS` lista).

Minden más fájlhoz (design, működés) nyugodtan fordulj hozzám, ha
változtatnál rajta.
