'use strict'

// TeSMP 26.3 istemci uyumlulugu.
// LimboAPI dogrulamasi normal bir 26.3 istemcisinden bekledigi iki seyi ister:
//   1) Tekne binisinde her fizik tick'inde steer_boat + look + vehicle_move + tick_end
//   2) Acilan tabela editorlerine, tabelada yazan duz metinle update_sign yaniti
// Bu modul yalnizca bu istemci davranislarini uretir; sunucu tarafinda degisiklik yapmaz.

const nbt = require('prismarine-nbt')

function metinBileseni (c) {
  if (c == null) return ''
  if (typeof c === 'string') return c
  if (Array.isArray(c)) return c.map(metinBileseni).join('')
  if (typeof c !== 'object') return String(c)
  if (c.keybind) return String(c.keybind)
  if (c.translate) return String(c.translate)
  if (c.text !== undefined) return String(c.text)
  if (c[''] !== undefined) return String(c[''])
  if (c.fallback !== undefined) return String(c.fallback)
  return ''
}

function nbtBasit (v) {
  try { return nbt.simplify(v) } catch { return v && v.value !== undefined ? v.value : v }
}

/**
 * Botun ham istemci katmanina limbo uyumlulugunu ekler.
 * @param {import('@wp2508/mineflayer').Bot} bot
 * @param {{ olay?: (ad: string, veri?: object) => void }} [secenekler]
 */
function kur (bot, secenekler = {}) {
  const c = bot && bot._client
  if (!c) throw new Error('İstemci katmanı bulunamadı')
  if (c.__tesmpUyum) return c.__tesmpUyum

  const olay = typeof secenekler.olay === 'function' ? secenekler.olay : () => {}
  const yaz = c.write.bind(c)
  let benimId = null
  let bindi = false
  let tekne = null
  let tickNo = 0
  const isaretler = new Map()
  const isaretAnahtari = konum => `${Math.round(konum.x)},${Math.round(konum.y)},${Math.round(konum.z)}`

  c.on('login', data => {
    benimId = data.entityId
  })

  c.on('spawn_entity', data => {
    if (Number(data.type) !== 90) return // sandal / tekne
    tekne = {
      x: data.x,
      y: data.y,
      z: data.z,
      yaw: Number.isFinite(data.yaw) ? data.yaw : 0,
      pitch: Number.isFinite(data.pitch) ? data.pitch : 0,
      hiz: 0
    }
    tickNo = 0
  })

  c.on('set_passengers', data => {
    const benden = Array.isArray(data.passengers) && data.passengers.includes(benimId)
    if (benden) {
      if (!bindi) {
        bindi = true
        tickNo = 0
        if (tekne) tekne.hiz = 0
        olay('tekne-binildi', { id: data.entityId })
      }
    } else if (bindi && Array.isArray(data.passengers) && data.passengers.length === 0) {
      bindi = false
      olay('tekne-inildi')
    }
  })

  c.on('tile_entity_data', data => {
    if (!data || !data.location || !data.nbtData) return
    try { isaretler.set(isaretAnahtari(data.location), nbtBasit(data.nbtData)) } catch {}
  })

  c.on('open_sign_entity', data => {
    if (!data || !data.location) return
    const kayit = isaretler.get(isaretAnahtari(data.location))
    const taraf = data.slot === 'back' ? 'back_text' : 'front_text'
    const mesajlar = kayit && kayit[taraf] && Array.isArray(kayit[taraf].messages) ? kayit[taraf].messages : []
    const satirlar = mesajlar.map(metinBileseni)
    while (satirlar.length < 4) satirlar.push('')
    try {
      // Vanilya istemcisi, açık tabela düzenleme ekranı kapanırken bu paketi yollar.
      yaz('update_sign', { location: data.location, lines: satirlar.slice(0, 4), slot: data.slot || 'front' })
      olay('tabela-yanitlandi')
    } catch (e) {
      olay('tabela-hatasi', { mesaj: e.message })
    }
  })

  // Mineflayer bot.vehicle iken zaten her tick bir 'look' paketi uretir.
  // Onu yakalayip gercek istemcinin paket sirasini tamamliyoruz.
  c.write = function (name, params) {
    if (name === 'look' && bindi && tekne && c.state === 'play') {
      yaz('steer_boat', { leftPaddle: false, rightPaddle: false })
      yaz('look', params)
      // Tekne yer cekimi: ilk tick -0.04, sonra hiz her tick 0.04 artar.
      tickNo++
      tekne.hiz -= 0.04
      tekne.y += tekne.hiz
      yaz('vehicle_move', {
        movingTo: {
          position: { x: tekne.x, y: tekne.y, z: tekne.z },
          yaw: tekne.yaw,
          pitch: tekne.pitch
        },
        onGround: false
      })
      return
    }
    return yaz(name, params)
  }

  const api = { kuruldu: true }
  Object.defineProperty(c, '__tesmpUyum', { value: api, configurable: true })
  return api
}

module.exports = { kur, metinBileseni }
