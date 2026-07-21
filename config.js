// ============================================================================
//  KONFIGURÁCIÓ – ezt a fájlt kell kitöltened a telepítés előtt.
//  A README-DEPLOY.md pontosan leírja, honnan szerzed be ezeket az értékeket.
// ============================================================================

window.APP_CONFIG = {
  // Google Cloud OAuth 2.0 Client ID (a Google Cloud Console-ból)
  CLIENT_ID: "852619955613-djbd9remcl8o4vq24c9qfv6r7rj98lpo.apps.googleusercontent.com",

  // A közös Google Sheet azonosítója (a táblázat URL-jéből:
  // https://docs.google.com/spreadsheets/d/EZ_AZ_AZONOSÍTÓ/edit)
  SPREADSHEET_ID: "1kay4VG4j9614Cv87e2VciFLgcS2H4ePHewoutudzJPo",

  // A munkalap neve, ahol az adatok vannak
  SHEET_NAME: "Úszás órarend",

  // Esemény alapadatok
  EVENT_TITLE: "Úszás",
  REMINDER_MINUTES: 60,
  MIN_DURATION_MIN: 60,
  MAX_DURATION_MIN: 180,
  TIME_ZONE: "Europe/Budapest",

  // Résztvevők e-mail címei – ezek alapján hívja meg az app az embereket
  PARTICIPANTS: [
    { key: "heni",   label: "Heni",   email: "heni.adam2000@gmail.com" },
    { key: "berni",  label: "Berni",  email: "bernadett.adam.1997@gmail.com" },
    { key: "andris", label: "Andris", email: "fuleandris@gmail.com" },
    { key: "kata",   label: "Kata",   email: "kallai.kata.sara22@gmail.com" },
    { key: "dani",   label: "Dani",   email: "takacsdanny@gmail.com" }
  ]
};
