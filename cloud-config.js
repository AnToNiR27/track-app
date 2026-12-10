// Nuvio – Cloud-Konto (Supabase). Solange url und key leer sind, läuft die App wie bisher nur lokal.
// Die Werte findest du in Supabase unter Project Settings > API (Project URL und "anon public" Key).
// Der anon-Key ist öffentlich gedacht und darf hier stehen. Den "service_role"-Key NIEMALS hier eintragen.
window.NUVIO_CLOUD = {
  url: "https://vtyyxpakojrwgygrgtnq.supabase.co",
  key: "sb_publishable_eFPvv0tly-nsMWcBFZxkcw_-Hy843zm",
  // Anbieter, die in Supabase unter Authentication > Providers eingeschaltet sind:
  google: false,
  apple: false
};
