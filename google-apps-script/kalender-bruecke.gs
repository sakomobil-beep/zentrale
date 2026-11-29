// Brücke: Google Kalender <-> Kingmans Zentrale (29.11.2026: lesen UND schreiben)
// SCHLUESSEL schützt alles – ohne richtigen Schlüssel passiert nichts.
// const SCHLUESSEL = …  (steht nur im Google-Script, nicht hier)
const TZ = 'Europe/Berlin';

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.key !== SCHLUESSEL) return json({ error: 'Falscher Schlüssel' });
  try {
    if (p.a === 'add') return json(neu(p));
    if (p.a === 'edit') return json(aendern(p));
    if (p.a === 'del') return json(loeschen(p));
    return json({ events: liste() });
  } catch (err) {
    return json({ error: String(err && err.message || err) });
  }
}

// Alle Termine: 60 Tage zurück bis 1 Jahr voraus, aus allen angezeigten Kalendern
function liste() {
  const von = new Date(); von.setDate(von.getDate() - 60);
  const bis = new Date(); bis.setFullYear(bis.getFullYear() + 1);
  const events = [];
  CalendarApp.getAllCalendars().filter(c => !c.isHidden()).forEach(cal => {
    const eigen = cal.isOwnedByMe();
    cal.getEvents(von, bis).forEach(ev => {
      const allDay = ev.isAllDayEvent();
      const s = ev.getStartTime();
      let en = ev.getEndTime();
      if (allDay) en = new Date(en.getTime() - 1); // Ende bei Ganztags ist exklusiv
      events.push({
        d: Utilities.formatDate(s, TZ, 'yyyy-MM-dd'),
        e: Utilities.formatDate(en, TZ, 'yyyy-MM-dd'),
        t: allDay ? '' : Utilities.formatDate(s, TZ, 'HH:mm'),
        b: allDay ? '' : Utilities.formatDate(ev.getEndTime(), TZ, 'HH:mm'),
        s: ev.getTitle() || '(ohne Titel)',
        o: ev.getLocation() || '',
        id: ev.getId(),
        c: cal.getId(),
        k: cal.getName(),
        w: eigen && !ev.isRecurringEvent(),   // in der Zentrale änderbar?
        r: ev.isRecurringEvent()
      });
    });
  });
  return events;
}

function zeit(datum, uhr) { return Utilities.parseDate(datum + ' ' + (uhr || '00:00'), TZ, 'yyyy-MM-dd HH:mm'); }
function tagDanach(d) { const x = new Date(d.getTime()); x.setDate(x.getDate() + 1); return x; }
function pruefen(p) {
  if (!p.titel || !/^\d{4}-\d{2}-\d{2}$/.test(p.datum || '')) throw new Error('Titel und Datum fehlen');
  if (p.bisdatum && !/^\d{4}-\d{2}-\d{2}$/.test(p.bisdatum)) throw new Error('Bis-Datum ungültig');
  ['von', 'bis'].forEach(k => { if (p[k] && !/^\d{2}:\d{2}$/.test(p[k])) throw new Error('Uhrzeit ungültig'); });
}
function setzen(ev, p) {
  ev.setTitle(p.titel);
  ev.setLocation(p.ort || '');
  const bisDatum = p.bisdatum || p.datum;
  if (!p.von) {
    if (bisDatum === p.datum) ev.setAllDayDate(zeit(p.datum));
    else ev.setAllDayDates(zeit(p.datum), tagDanach(zeit(bisDatum)));
  } else {
    const s = zeit(p.datum, p.von);
    let en = p.bis ? zeit(bisDatum, p.bis) : new Date(s.getTime() + 3600000);
    if (en <= s) en = new Date(s.getTime() + 3600000);
    ev.setTime(s, en);
  }
}

function neu(p) {
  pruefen(p);
  const cal = CalendarApp.getDefaultCalendar();
  const bisDatum = p.bisdatum || p.datum;
  let ev;
  if (!p.von) {
    ev = bisDatum === p.datum ? cal.createAllDayEvent(p.titel, zeit(p.datum)) : cal.createAllDayEvent(p.titel, zeit(p.datum), tagDanach(zeit(bisDatum)));
  } else {
    const s = zeit(p.datum, p.von);
    let en = p.bis ? zeit(bisDatum, p.bis) : new Date(s.getTime() + 3600000);
    if (en <= s) en = new Date(s.getTime() + 3600000);
    ev = cal.createEvent(p.titel, s, en);
  }
  if (p.ort) ev.setLocation(p.ort);
  return { ok: true, id: ev.getId() };
}

function finden(p) {
  const cal = CalendarApp.getCalendarById(p.c);
  if (!cal || !cal.isOwnedByMe()) throw new Error('Kalender nicht änderbar');
  const ev = cal.getEventById(p.id);
  if (!ev) throw new Error('Termin nicht gefunden');
  if (ev.isRecurringEvent()) throw new Error('Serientermine bitte in Google Kalender ändern');
  return ev;
}
function aendern(p) { pruefen(p); const ev = finden(p); setzen(ev, p); return { ok: true }; }
function loeschen(p) { finden(p).deleteEvent(); return { ok: true }; }

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
