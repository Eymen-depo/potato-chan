// Sunucunun açtığı giriş penceresini (dialog) okur ve düğmelerine basar (26.3)
const nbt = require('prismarine-nbt')

// Minecraft yazı bileşenini düz metne çevirir; texture pack sembollerini atar
function duz (c) {
  if (c == null) return ''
  if (typeof c !== 'object') return String(c).replace(/[\uE000-\uF8FF\u{F0000}-\u{10FFFD}]|§./gu, '')
  if (Array.isArray(c)) return c.map(duz).join('')
  if (c.type && c.value !== undefined) return duz(c.value) // NBT sarmalayıcı
  return duz(c.text ?? c[''] ?? c.fallback ?? c.contents ?? '') + duz(c.extra) + duz(c.with)
}
// NBT sarmalayicisi ile dialogun kendi "type" alanini karistirma.
// Ornek: dialog.type = "minecraft:multi_action" bir NBT etiketi degildir.
const NBT_ETIKETLERI = new Set(['byte', 'short', 'int', 'long', 'float', 'double', 'string', 'list', 'compound', 'byteArray', 'intArray', 'longArray'])
const nbtSarmal = v => !!v && typeof v === 'object' && typeof v.type === 'string' && NBT_ETIKETLERI.has(v.type) &&
  Object.prototype.hasOwnProperty.call(v, 'value')
const coz = v => {
  if (!nbtSarmal(v)) return v
  try { return nbt.simplify(v) } catch { return v.value }
}
const metin = v => { if (typeof v === 'string') { try { v = JSON.parse(v) } catch {} } return duz(coz(v)).trim() }

// 26.x: dialog alanı satır içi NBT ya da { name:'data', type:'anonymousNbt', value } olabilir
function dialogCoz (paket) {
  let d = paket && paket.dialog !== undefined ? paket.dialog : paket
  if (d && d.data !== undefined) d = d.data
  if (d && d.name === 'data' && d.value !== undefined && !nbtSarmal(d)) d = d.value
  d = coz(d)
  return d && typeof d === 'object' && !Buffer.isBuffer(d) ? d : null
}

const girdiListesi = d => (Array.isArray(d.inputs) ? d.inputs : []).map(i => ({
  anahtar: i.key,
  etiket: metin(i.label) || (i.label && i.label.contents ? metin(i.label.contents) : '') || i.key,
  deger: i.initial ?? ''
}))

const dugmeListesi = d => {
  const liste = []
  for (const a of [...(d.actions || []), d.yes, d.no, d.action, d.exit_action]) {
    if (!a) continue
    const etiket = metin(a.label) || metin(a.text) || (a.action && a.action.id) || 'Düğme'
    liste.push({ yazi: etiket, eylem: a.action || a })
  }
  return liste
}

function dialogOku (paket) {
  const d = dialogCoz(paket)
  if (!d) return null
  const govde = [].concat(d.body || []).map(x => metin(x.contents ?? x.item?.description ?? x)).join('\n')
  return {
    baslik: metin(d.title).trim(),
    govde: govde.trim(),
    girdiler: girdiListesi(d),
    dugmeler: dugmeListesi(d),
    liste: (d.actions || []).length
  }
}

// Şifre isteyen pencerede "giriş" düğmesini bulur. Emin değilse -1.
function girisDugmesi (d) {
  if (!d || d.girdiler.length !== 1) return -1
  const metinler = JSON.stringify([d.baslik, d.govde, d.girdiler])
  if (!/şifre|sifre|password|parola|giriş|giris|login/i.test(metinler)) return -1
  const ad = b => `${b.yazi} ${b.eylem?.id || ''} ${b.eylem?.template || ''}`.toLocaleLowerCase('tr')
  let i = d.dugmeler.findIndex(b => /giriş|giris|login/.test(ad(b)) && !/unut|forgot|reset|çık|cik|exit|quit/.test(ad(b)))
  if (i >= 0) return i
  const son = (d.liste || d.dugmeler.length || 1) - 1
  return d.dugmeler[son] && !/unut|forgot|reset|çık|cik|exit|quit/.test(ad(d.dugmeler[son])) ? son : -1
}

const nbtEtiket = v => {
  if (typeof v === 'boolean') return nbt.byte(+v)
  if (typeof v === 'number') return Number.isInteger(v) ? nbt.int(v) : nbt.float(v)
  return nbt.string(String(v))
}

// Düğmeye basar. run_command -> sohbet komutu, custom -> custom_click_action
function bas (bot, d, i, degerler) {
  const e = d.dugmeler[i]?.eylem
  if (!e) return false
  const tur = String(e.type || '').replace('minecraft:', '')
  if (tur === 'run_command' && e.command) { bot.chat('/' + String(e.command).replace(/^\//, '')); return true }
  if (tur === 'dynamic/run_command' && e.template) {
    bot.chat('/' + String(e.template).replace(/\$\((\w+)\)/g, (_, k) => degerler[k] ?? '').replace(/^\//, ''))
    return true
  }
  if (tur !== 'custom' && tur !== 'dynamic/custom') return false
  const alanlar = tur === 'custom' ? (e.payload || {}) : { ...(e.additions || {}), ...degerler }
  const deger = Object.fromEntries(Object.entries(alanlar).map(([k, v]) => [k, nbtEtiket(v)]))
  const nbtVeri = nbt.comp(deger)
  try {
    bot._client.write('custom_click_action', { id: e.id, nbt: nbtVeri })
    return true
  } catch (hata) {
    // Kütüphane NBT'yi yazamazsa ham paket olarak gönder
    try {
      const veri = nbt.protos.big.createPacketBuffer('anonymousNbt', { type: 'compound', value: deger })
      const idAd = nbt.protos.big.createPacketBuffer('string', String(e.id ?? ''))
      const idUzunluk = nbt.protos.big.createPacketBuffer('varint', idAd.length)
      const cerceve = Buffer.concat([Buffer.from([0x44]), idUzunluk, idAd, veri])
      const dis = nbt.protos.big.createPacketBuffer('varint', cerceve.length)
      bot._client.writeRaw(Buffer.concat([dis, cerceve]))
      return true
    } catch (hata2) { throw new Error('Dialog düğmesi gönderilemedi: ' + hata.message + ' / ' + hata2.message) }
  }
}

module.exports = { duz, metin, dialogOku, girisDugmesi, bas }
