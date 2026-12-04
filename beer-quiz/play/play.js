'use strict';
(() => {
  const q = new URLSearchParams(location.search);
  const mode = q.get('mode');
  const day = q.get('day');
  const deck = q.get('deck');
  const code = q.get('code') || '';
  const privateMatch = mode === 'rush' || mode === 'showdown';
  const allowed = privateMatch ? ['mode', 'code'] : ['mode', 'day', 'deck'];
  const validDay = !q.has('day') || (/^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day + 'T'));
  const valid = [...q.keys()].every(k => allowed.includes(k) && q.getAll(k).length === 1) &&
    (privateMatch ? /^[A-HJ-NP-Z2-9]{10}$/.test(code) :
    mode === 'daily' && validDay && (!q.has('deck') || ['ranked','solo'].includes(deck)));
  const lang = (navigator.language || 'en').split('-')[0];
  const words = {
    en:['Guess today’s five beers','A friend invited you to a Showdown','A friend invited you to Bottle Rush','Open Beer Arcade','Copy invite code','Code copied','Use this code in Beer Arcade if your phone asks you to join manually.','Open the shared Daily in Beer Arcade. Older challenges open today’s five.','This invitation is incomplete. Ask your friend for a new link.','The multiplayer update is in testing. The classic Android game is available below.','Google Play · classic quiz','Try a bottle in your browser','App Store','Select the code above to copy it.'],
    es:['Adivina las cinco cervezas de hoy','Te han invitado a un duelo','Te han invitado a Bottle Rush','Abrir Beer Arcade','Copiar código','Código copiado','Usa el código en Beer Arcade para unirte manualmente.','Abre el reto diario en Beer Arcade. Los retos anteriores abren la ronda de hoy.','La invitación está incompleta. Pide otro enlace.','La actualización multijugador está en pruebas. El juego clásico de Android está disponible abajo.','Google Play · juego clásico','Prueba una botella en el navegador','App Store','Selecciona el código para copiarlo.'],
    he:['זהו את חמש הבירות של היום','קיבלתם הזמנה לדו־קרב','קיבלתם הזמנה למרוץ הבקבוקים','פתיחת Beer Arcade','העתקת קוד','הקוד הועתק','אפשר להצטרף ידנית עם הקוד הזה בתוך Beer Arcade.','פתחו את החמישייה היומית במשחק. קישור ישן יפתח את האתגר של היום.','חסרים פרטים בהזמנה. בקשו קישור חדש.','העדכון החברתי בבדיקות. משחק האנדרואיד הקלאסי זמין למטה.','Google Play · המשחק הקלאסי','נסו לזהות בקבוק בדפדפן','App Store','בחרו את הקוד למעלה כדי להעתיק אותו.']
  };
  const w = Object.hasOwn(words,lang) ? words[lang] : words.en;
  document.documentElement.lang = w === words.en ? 'en' : lang;
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  const el = id => document.getElementById(id);
  el('title').textContent = valid ? w[mode === 'daily' ? 0 : mode === 'showdown' ? 1 : 2] : 'Beer Arcade';
  el('message').textContent = w[valid ? privateMatch ? 6 : 7 : 8];
  el('installation').textContent = w[9];
  el('sample').textContent = w[11];
  const ios = el('ios');
  if (/^\d{6,12}$/.test(ios.dataset.storeId)) {
    ios.href = 'https://apps.apple.com/app/id' + ios.dataset.storeId;
    ios.textContent = w[12]; ios.hidden = false;
  }
  const android = el('android');
  const androidReleased = android?.dataset.arcadeReleased === 'true';
  if (android && !androidReleased) android.textContent = w[10];
  if (androidReleased || !ios.hidden) {
    el('installation').textContent = lang === 'he'
      ? 'אחרי ההתקנה, חזרו לקישור הזה ופתחו את האתגר.'
      : lang === 'es' ? 'Después de instalar, vuelve a este enlace para abrir el desafío.'
      : 'After installing, return to this link to open the challenge.';
  }
  if (!valid) return;
  const open = el('open');
  open.textContent = w[3];
  open.href = 'beerarcade://play?' + q.toString();
  open.hidden = false;
  if (!privateMatch) return;
  el('code').textContent = code;
  const copy = el('copy');
  copy.textContent = w[4]; copy.hidden = false;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code); el('status').textContent = w[5]; }
    catch { el('status').textContent = w[13]; }
  });
})();
