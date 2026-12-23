/**
 * A private inbox for bank SMS, used by the My Expenses app. Paste into https://script.google.com
 * and deploy as a Web app (Execute as: Me, Who has access: Anyone). See BANK-SMS-SETUP.md.
 *
 *   ?key=K&sms=TEXT   store one bank message  (called by the iPhone shortcut)
 *   ?key=K            list waiting messages   (called by the app)
 *   ?key=K&ack=ID,ID  delete received ones    (called by the app)
 */
const SECRET = 'CHANGE-ME'; // your own long password: letters and numbers only

// Only real transaction messages are stored. OTPs and other texts are thrown away.
const TXN = /Rs\.?\s*[\d,]+(\.\d+)?\s+(To|From)\s+A\/C[\s\S]*Balance available/i;

function doGet(e) {
  const p = e.parameter;
  if (SECRET === 'CHANGE-ME' || p.key !== SECRET) return reply({ error: 'key' });
  const store = PropertiesService.getScriptProperties();

  if (p.sms !== undefined) {
    const text = String(p.sms).slice(0, 1000);
    if (!TXN.test(text)) return reply({ ok: true, ignored: true });
    const id = 'm' + Date.now() + '-' + Math.floor(Math.random() * 1e6);
    store.setProperty(id, JSON.stringify({ id: id, text: text, ts: Date.now() }));
    return reply({ ok: true });
  }

  if (p.ack) {
    p.ack.split(',').forEach(function (id) {
      if (/^m\d+-\d+$/.test(id)) store.deleteProperty(id);
    });
    return reply({ ok: true });
  }

  const all = store.getProperties();
  const items = Object.keys(all)
    .filter(function (k) { return /^m\d+-\d+$/.test(k); })
    .sort()
    .slice(0, 50)
    .map(function (k) { return JSON.parse(all[k]); });
  return reply({ items: items });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
