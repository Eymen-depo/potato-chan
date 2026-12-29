'use strict'

// Nöbetçi AFK — Minecraft 26.3 / TeSMP uyumlu yerel panel
const http = require('http')
const fs = require('fs')
const path = require('path')
const mineflayer = require('@wp2508/mineflayer')
const E = require('./ekran')
const U = require('./uyum')

const PANEL = Number(process.env.PANEL_PORT) || 3000
const DOSYA = path.join(__dirname, 'ayar.json')
const VARSAYILAN = {
  host: 'play.tesmp.net',
  port: 25565,
  sunucuSurumu: '26.3',
  username: '',
  afkSaniye: 45,
  yenidenBaglan: true,
  girisSonrasi: ''
}

let ayar = { ...VARSAYILAN }
let ekran = { no: 0, dialog: null }
let bot = null
let istenen = false
let durum = 'Kapalı'
let deneme = 0
let siraZamani = null
let afk = null
let sayac = 0
let sifreHatasi = 0
let sifre = '' // yalnızca çalışma sürecinin belleğinde; diske asla yazılmaz
const gizliParolalar = new Set()
const kayit = []
const cerezler = new Map()

function ekleGizli (deger) {
  if (typeof deger === 'string' && deger.length) gizliParolalar.add(deger)
}

function log (yazi) {
  let metin = String(yazi)
  for (const gizli of gizliParolalar) if (gizli) metin = metin.split(gizli).join('******')
  const satir = { n: ++sayac, t: new Date().toLocaleTimeString('tr-TR'), yazi: metin }
  kayit.push(satir)
  if (kayit.length > 400) kayit.shift()
  console.log(metin)
}

const tazele = () => { ekran.no++ }

function ayarDosyasiniYaz () {
  const yazilacak = {}
  for (const k of Object.keys(VARSAYILAN)) yazilacak[k] = ayar[k]
  fs.writeFileSync(DOSYA, JSON.stringify(yazilacak, null, 2) + '\n', 'utf8')
}

function ayarlariYukle () {
  let eskiDuzSifre = ''
  try {
    const ham = JSON.parse(fs.readFileSync(DOSYA, 'utf8'))
    if (ham && typeof ham === 'object') {
      // Eski sürümlerdeki düz metin şifreyi belleğe alıp dosyadan kaldır.
      if (typeof ham.password === 'string' && ham.password.length) eskiDuzSifre = ham.password
      for (const k of Object.keys(VARSAYILAN)) if (ham[k] !== undefined) ayar[k] = ham[k]
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('Ayar dosyası okunamadı:', e.message)
  }
  if (eskiDuzSifre) {
    sifre = eskiDuzSifre
    ekleGizli(sifre)
    try {
      ayarDosyasiniYaz()
      log('Eski ayar dosyasındaki açık şifre dosyadan kaldırıldı; bu çalışma için bellekte tutuluyor.')
    } catch (e) {
      log('Ayar dosyası temizlenemedi: ' + e.message)
    }
  }
}

function kaydet (y) {
  if (!y || typeof y !== 'object') return
  for (const k of ['host', 'sunucuSurumu', 'username', 'girisSonrasi']) {
    if (typeof y[k] === 'string') ayar[k] = y[k].trim()
  }
  const port = Number(y.port)
  if (Number.isInteger(port) && port > 0 && port < 65536) ayar.port = port
  const afkSayi = Number(y.afkSaniye)
  if (Number.isFinite(afkSayi) && afkSayi >= 10) ayar.afkSaniye = Math.round(afkSayi)
  if (y.yenidenBaglan !== undefined) ayar.yenidenBaglan = !!y.yenidenBaglan
  // password burada bilinçli olarak ele alınmaz; ayar nesnesinde hiçbir zaman tutulmaz.
  try { ayarDosyasiniYaz() } catch (e) { log('Ayarlar kaydedilemedi: ' + e.message) }
}

// --- bağlantı ve doğrulama -------------------------------------------------
function baglan () {
  clearTimeout(siraZamani)
  siraZamani = null
  if (!istenen) return
  if (!ayar.host) {
    istenen = false
    durum = 'Kapalı'
    return log('Sunucu adresi yazılmadı')
  }
  durum = 'Bağlanıyor'
  tazele()
  log(`Bağlanılıyor: ${ayar.host}:${ayar.port} (sürüm ${ayar.sunucuSurumu})`)

  let b
  try {
    b = mineflayer.createBot({
      host: ayar.host,
      port: ayar.port,
      username: ayar.username,
      version: ayar.sunucuSurumu || '26.3',
      auth: 'offline',
      hideErrors: true
    })
  } catch (e) {
    log('Hata: ' + e.message)
    durum = 'Kapalı'
    istenen = false
    tazele()
    return
  }
  bot = b
  const basladi = Date.now()
  let sifreGitti = false
  let sonraGitti = false
  let oyunaGirildi = false
  let girisBasarili = false
  let playLogin = 0
  let konfigGecisi = 0
  let tekneLoglandi = false
  let tabelaLoglandi = false
  let hedefte = false

  try {
    U.kur(b, {
      olay: (ad, veri) => {
        if (ad === 'tekne-binildi' && !tekneLoglandi) {
          tekneLoglandi = true
          log('Limbo doğrulaması: tekne aşamasına geçildi')
        } else if (ad === 'tabela-yanitlandi' && !tabelaLoglandi) {
          tabelaLoglandi = true
          log('Limbo doğrulaması: istemci yanıtları gönderiliyor')
        } else if (ad === 'tabela-hatasi') {
          log('Tabela yanıtı gönderilemedi: ' + (veri && veri.mesaj))
        }
      }
    })
  } catch (e) {
    log('Uyumluluk katmanı kurulamadı: ' + e.message)
  }

  const sonra = () => {
    if (sonraGitti || !ayar.girisSonrasi || bot !== b) return
    sonraGitti = true
    setTimeout(() => {
      if (bot !== b || !b._client || b._client.state !== 'play') return
      try {
        b.chat(ayar.girisSonrasi)
        log('Giriş sonrası komut gönderildi')
      } catch (e) { log('Giriş sonrası komut gönderilemedi: ' + e.message) }
    }, 3000)
  }

  const hedefeGirildi = () => {
    durum = 'Sunucuda'
    tazele()
    girisBasarili = true
    if (sifre || gizliParolalar.size) {
      sifre = ''
      gizliParolalar.clear()
      log('Şifre bellekten temizlendi.')
    }
    if (!hedefte) {
      hedefte = true
      log('Hedef sunucuya girildi')
    }
    sonra()
  }

  const basarili = () => {
    if (!girisBasarili) {
      log('Doğrulama başarılı.')
    }
    hedefeGirildi()
  }

  b.once('login', () => {
    const c = b._client

    // Çerezler: sunucu isterse bu oturumda saklanan değeri gönder.
    c.on('store_cookie', p => {
      try {
        if (p.value) cerezler.set(p.key, p.value)
        else cerezler.delete(p.key)
      } catch {}
    })
    c.on('cookie_request', p => {
      const anahtar = p.cookie ?? p.key
      const deger = cerezler.get(anahtar)
      try { c.write('cookie_response', { key: anahtar, value: deger || undefined }) } catch {}
    })

    // Velocity oyuncuyu başka bir sunucuya yönlendirirse oraya bağlan.
    c.on('transfer', p => {
      log(`Sunucu yönlendirdi: ${p.host}:${p.port}`)
      ayar.host = p.host
      ayar.port = p.port
      kaydet({})
      try { b.quit() } catch {}
      setTimeout(() => { if (istenen) baglan() }, 1500)
    })

    // Chunk batch: vanilla istemci gibi teyit et (sunucu isterse).
    let chunkSayaci = 0
    let chunkZamani = null
    let bekliyor = false
    c.on('chunk_batch_start', () => {
      bekliyor = true
      chunkSayaci = 0
      clearTimeout(chunkZamani)
    })
    c.on('map_chunk', () => { if (bekliyor) chunkSayaci++ })
    c.on('chunk_batch_finished', () => {
      if (!bekliyor) return
      bekliyor = false
      const n = chunkSayaci
      chunkSayaci = 0
      try { c.write('chunk_batch_received', { chunksPerTick: Math.min(8, Math.max(1, n)) }) } catch {}
    })

    // Sunucunun doğrulama durum geçişlerini kullanıcıya sade biçimde bildir.
    c.on('start_configuration', () => {
      konfigGecisi++
      if (!hedefte) log('Sunucu geçişi hazırlanıyor...')
    })
    c.on('login', () => {
      playLogin++
      if (girisBasarili && playLogin >= 2) hedefeGirildi()
    })

    // Giriş / kayıt penceresi (26.3 show_dialog)
    c.on('show_dialog', p => {
      const d = E.dialogOku(p)
      if (!d) {
        ekran.dialog = null
        tazele()
        return log('Sunucu okunamayan bir pencere açtı')
      }
      ekran.dialog = d
      durum = 'Giriş bekleniyor'
      tazele()
      log('Pencere açıldı: ' + (d.baslik || '(başlıksız)'))
      if (d.govde) log(d.govde.replace(/\s+/g, ' ').slice(0, 260))
      const i = E.girisDugmesi(d)
      if (i < 0) {
        log('Giriş düğmesi bulunamadı. Pencereyi panelden kontrol edin.')
        return
      }
      if (sifreGitti) {
        log('Pencere yeniden açıldı. Şifreyi paneldeki alana yazıp "Giriş yap" düğmesine basın.')
        sifreHatasi++
        return
      }
      if (!sifre) {
        log('Şifre isteniyor. Pencereye yazıp "Giriş yap" düğmesine basın.')
        return
      }

      // Otomatik gönderimde pencereyi hemen panelden kaldır: çift tıklama ikinci
      // bir şifre paketi üretmesin. Düğme seçimi ve d local değişkeninde durur.
      sifreGitti = true
      ekran.dialog = null
      tazele()
      log('Şifre giriş penceresine otomatik gönderiliyor...')
      setTimeout(() => {
        if (bot !== b || b._client.state !== 'play') return
        try {
          const ok = E.bas(b, d, i, { [d.girdiler[0].anahtar]: sifre })
          if (!ok) log('Giriş düğmesi gönderilemedi: işlem desteklenmiyor')
        } catch (e) {
          log('Giriş gönderilemedi: ' + e.message)
        }
      }, 1000)
    })
    c.on('clear_dialog', () => {
      ekran.dialog = null
      tazele()
    })
  })

  b.on('resourcePack', () => {
    log('Texture pack kabul edildi')
    b.acceptResourcePack()
  })
  b.on('windowOpen', w => { log('Menü açıldı: ' + E.metin(w.title)); tazele(); w.on('updateSlot', tazele) })
  b.on('windowClose', tazele)
  b.on('heldItemChanged', tazele)

  b.on('messagestr', m => {
    if (!m) return
    log(m)
    if (!girisBasarili && /(giriş|giris)\s+başarılı|başarıyla giriş|giris basarili/i.test(m)) {
      basarili()
    } else if (!hedefte && /sıraya alındın|siraya alindin|sıradaki yerin|oyuna hoş geldin/i.test(m)) {
      hedefeGirildi()
    }
  })

  b.on('spawn', () => {
    if (!hedefte) log('Oyun dünyasına girildi')
    hedefte = true
    durum = 'Sunucuda'
    tazele()
    if (!oyunaGirildi) oyunaGirildi = true
    sonra()
    clearInterval(afk)
    afk = setInterval(() => {
      if (!bot || bot !== b || !b.entity || ekran.dialog || b.currentWindow) return
      try {
        b.look(b.entity.yaw + 0.6, 0, false)
        b.swingArm()
        b.setControlState('jump', true)
        setTimeout(() => { try { if (bot === b) b.setControlState('jump', false) } catch {} }, 250)
      } catch {}
    }, Math.max(10, ayar.afkSaniye) * 1000)
  })

  b.on('death', () => log('Bot öldü, yeniden doğuyor'))

  b.on('kicked', r => {
    const m = E.metin(r)
    log('Sunucudan atıldı: ' + m)
    if (/(yanlış|hatalı|wrong|incorrect).*(şifre|parola|password)|(şifre|parola|password).*(yanlış|hatalı|wrong|incorrect)/i.test(m)) sifreHatasi = 3
    // "… 9 dk 23 sn sonra tekrar dene" gibi bir süre varsa buna uy.
    const dk = m.match(/(\d+)\s*dk/i)
    const sn = m.match(/(\d+)\s*sn/i)
    if ((dk || sn) && /fazla|too many|başarısız giriş/i.test(m)) {
      const saniye = (dk ? +dk[1] * 60 : 0) + (sn ? +sn[1] : 0) + 5
      deneme = 0
      log(`Sunucu bu IP için ${saniye} sn beklememizi istiyor`)
      clearTimeout(siraZamani)
      siraZamani = setTimeout(() => {
        siraZamani = null
        if (istenen) baglan()
      }, saniye * 1000)
      durum = `${saniye} sn sonra tekrar deneyecek`
      tazele()
    }
  })

  b.on('error', e => log('Hata: ' + e.message))
  b.on('end', s => {
    if (bot !== b) return
    if (Date.now() - basladi > 60000) deneme = 0
    log('Bağlantı kesildi: ' + s)
    koptu()
  })
}

function koptu () {
  clearInterval(afk)
  afk = null
  bot = null
  ekran.dialog = null
  tazele()
  if (!istenen) {
    durum = 'Kapalı'
    return
  }
  if (!ayar.yenidenBaglan) {
    istenen = false
    durum = 'Kapalı'
    return
  }
  if (sifreHatasi >= 3) {
    istenen = false
    durum = "Şifre kabul edilmedi"
    sifre = ''
    gizliParolalar.clear()
    return log('Şifre kabul edilmiyor, bot durduruldu. Yeni şifreyle yeniden başlatın.')
  }
  if (siraZamani) return // sunucunun istediği bekleme zaten planlı
  deneme++
  // Sunucu başarısız girişlerde IP'yi kilitliyor: aralıkları giderek büyüt.
  const bekle = [15, 30, 60, 120, 300][Math.min(deneme - 1, 4)]
  durum = `${bekle} sn sonra tekrar deneyecek`
  tazele()
  log(`Bağlantı koptu; ${bekle} saniye sonra yeniden denenecek (${deneme}. deneme)`)
  siraZamani = setTimeout(() => {
    siraZamani = null
    if (istenen) baglan()
  }, bekle * 1000)
}

function durdur () {
  istenen = false
  clearTimeout(siraZamani)
  siraZamani = null
  clearInterval(afk)
  afk = null
  const b = bot
  bot = null
  ekran.dialog = null
  sifre = ''
  gizliParolalar.clear()
  durum = 'Kapalı'
  tazele()
  if (b) {
    try { b.quit() } catch {}
  }
  log('Bot durduruldu')
}

// --- panel -----------------------------------------------------------------
const esya = (x, i) => x && { i, ad: (x.customName && E.metin(x.customName)) || x.displayName, adet: x.count }

function ekranVerisi () {
  const w = bot && bot.currentWindow
  const d = ekran.dialog
  return {
    no: ekran.no,
    dialog: d && {
      baslik: d.baslik,
      govde: d.govde,
      girdiler: d.girdiler,
      dugmeler: d.dugmeler.map(x => ({
        yazi: x.yazi,
        giris: /(^|[:_/-])login$/i.test(String(x.eylem && x.eylem.id || ''))
      }))
    },
    menu: w && { baslik: E.metin(w.title), esyalar: w.slots.slice(0, w.inventoryStart).map(esya).filter(Boolean) },
    el: bot && bot.inventory ? bot.inventory.slots.slice(36, 45).map(esya).filter(Boolean) : []
  }
}

function cevapJson (res, nesne, kod = 200) {
  if (res.writableEnded) return
  res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(nesne))
}

const sunucu = http.createServer((req, res) => {
  // Panel yalnızca bu bilgisayardan kullanılabilir.
  const izinliHostlar = [`localhost:${PANEL}`, `127.0.0.1:${PANEL}`]
  if (!izinliHostlar.includes(req.headers.host)) return cevapJson(res, { hata: 'Erişim reddedildi.' }, 403)
  const url = new URL(req.url, `http://localhost:${PANEL}`)

  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    return res.end(fs.readFileSync(path.join(__dirname, 'index.html')))
  }
  if (req.method === 'GET' && url.pathname === '/durum') {
    const acik = { ...ayar }
    delete acik.password
    const sonra = +url.searchParams.get('sonra') || 0
    return cevapJson(res, {
      ekran: ekranVerisi(),
      durum,
      calisiyor: istenen,
      ayar: acik,
      can: bot && bot.health != null ? bot.health : null,
      aclik: bot && bot.food != null ? bot.food : null,
      sifreBellekte: !!sifre || gizliParolalar.size > 0,
      kayit: kayit.filter(k => k.n > sonra)
    })
  }
  if (req.method !== 'POST' || !String(req.headers['content-type'] || '').startsWith('application/json')) {
    return cevapJson(res, { hata: 'Bulunamadı.' }, 404)
  }
  let govde = ''
  let buyuk = false
  req.on('data', parca => {
    if (buyuk) return
    govde += parca
    if (govde.length > 20000) { buyuk = true; govde = '' }
  })
  req.on('end', () => {
    if (buyuk) return cevapJson(res, { hata: 'İstek çok büyük.' }, 413)
    let y
    try { y = JSON.parse(govde || '{}') } catch { return cevapJson(res, { hata: 'Geçersiz JSON.' }, 400) }

    if (url.pathname === '/baslat') {
      kaydet(y)
      if (typeof y.password === 'string' && y.password.length) {
        sifre = y.password
        ekleGizli(sifre)
      }
      if (!ayar.host) return cevapJson(res, { hata: 'Sunucu adresini yazın.' }, 400)
      if (!ayar.username) return cevapJson(res, { hata: 'Hesap adını yazın.' }, 400)
      if (!istenen) {
        istenen = true
        deneme = 0
        sifreHatasi = 0
        clearTimeout(siraZamani)
        siraZamani = null
        baglan()
      }
      return cevapJson(res, { tamam: true })
    }

    if (url.pathname === '/durdur') {
      durdur()
      return cevapJson(res, { tamam: true })
    }

    if (url.pathname === '/tikla') {
      if (!bot) return cevapJson(res, { hata: 'Bot bağlı değil.' }, 400)
      const i = Number(y.i)
      try {
        if (y.tur === 'dialog') {
          if (!ekran.dialog) return cevapJson(res, { hata: 'Açık giriş penceresi yok.' }, 400)
          const d = ekran.dialog
          const secilen = d.dugmeler[i]
          if (!secilen) return cevapJson(res, { hata: 'Geçersiz düğme.' }, 400)
          const girisEylemi = /(^|[:_/-])login$/i.test(String(secilen.eylem && secilen.eylem.id || ''))
          if (girisEylemi) {
            const degerler = {}
            for (const girdi of d.girdiler) {
              const deger = y.degerler && y.degerler[girdi.anahtar] !== undefined ? String(y.degerler[girdi.anahtar]) : ''
              if (!deger.length) return cevapJson(res, { hata: 'Lütfen şifre alanını doldurun.' }, 400)
              degerler[girdi.anahtar] = deger
              ekleGizli(deger)
            }
            if (!E.bas(bot, d, i, degerler)) return cevapJson(res, { hata: 'Giriş düğmesi gönderilemedi.' }, 400)
            log('Giriş bilgisi pencereye panelden gönderildi')
          } else {
            // Şifre alanındaki değerler yalnızca giriş düğmesine gider.
            if (!E.bas(bot, d, i, {})) return cevapJson(res, { hata: 'Bu düğme desteklenmiyor.' }, 400)
            log(`Pencere düğmesine basıldı: ${secilen.yazi || '(adsız)'}`)
          }
          ekran.dialog = null
          tazele()
        } else if (y.tur === 'menu' && bot.currentWindow) {
          bot.clickWindow(i, 0, 0).catch(e => log('Tıklanamadı: ' + e.message))
        } else if (y.tur === 'kapat' && bot.currentWindow) {
          bot.closeWindow(bot.currentWindow)
        } else if (y.tur === 'el' && i >= 0 && i < 9) {
          bot.setQuickBarSlot(i)
          bot.activateItem()
        }
      } catch (e) {
        log('Tıklanamadı: ' + e.message)
        return cevapJson(res, { hata: 'İşlem uygulanamadı.' }, 400)
      }
      ekran.no++
      return cevapJson(res, { tamam: true })
    }

    if (url.pathname === '/yaz') {
      if (!bot || !bot._client || bot._client.state !== 'play' || durum !== 'Sunucuda') {
        return cevapJson(res, { hata: 'Bot henüz oyun sohbetinde değil.' }, 400)
      }
      bot.chat(String(y.mesaj || '').slice(0, 256))
      return cevapJson(res, { tamam: true })
    }

    return cevapJson(res, { hata: 'Bulunamadı.' }, 404)
  })
})

sunucu.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`Panel portu ${PANEL} kullanımda. Diğer Nöbetçi AFK penceresini kapatıp tekrar deneyin.`)
  else console.error('Panel başlatılamadı:', e.message)
  process.exitCode = 1
})

ayarlariYukle()
sunucu.listen(PANEL, '127.0.0.1', () => {
  log(`Panel hazır: http://localhost:${PANEL}`)
})
