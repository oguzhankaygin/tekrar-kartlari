import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

test('Service worker önbellek listesindeki bütün dosyalar mevcut', async () => {
  const kok = new URL('../docs/', import.meta.url);
  const kaynak = await readFile(new URL('sw.js', kok), 'utf8');
  const olaylar = {};
  let bekleyen;
  let eklenen;
  runInNewContext(kaynak, {
    self: { addEventListener(ad, islev) { olaylar[ad] = islev; } },
    caches: { async open(ad) {
      assert.equal(ad, 'tekrar-kartlari-v2');
      return { addAll(liste) { eklenen = Array.from(liste); } };
    } },
  });
  olaylar.install({ waitUntil(soz) { bekleyen = soz; } });
  await bekleyen;
  const dosyalar = await readdir(kok, { recursive: true, withFileTypes: true });
  const beklenen = dosyalar.filter(d => d.isFile())
    .map(d => './' + (d.parentPath.endsWith('/lib') ? 'lib/' : '') + d.name);
  assert.deepEqual(eklenen.sort(), ['./', ...beklenen].sort());
  await Promise.all(eklenen.map(dosya => access(new URL(dosya, kok))));
});

test('Service worker ağı önce dener, çevrimdışı sorgu parametresini yok sayar', async () => {
  const kaynak = await readFile(new URL('../docs/sw.js', import.meta.url), 'utf8');
  const olaylar = {};
  const cagrilar = [];
  let cevrimdisi = false;
  runInNewContext(kaynak, {
    URL,
    Response,
    self: {
      location: { origin: 'https://okul.test' },
      clients: { async claim() { cagrilar.push('claim'); } },
      addEventListener(ad, islev) { olaylar[ad] = islev; },
    },
    caches: {
      async open() {
        return {
          async put(istek) { cagrilar.push(['put', istek.url]); },
          async match(istek, secenek) { return secenek.ignoreSearch ? new Response('önbellek') : undefined; },
        };
      },
      async keys() { return ['tekrar-kartlari-v0', 'tekrar-kartlari-v2', 'diger-site']; },
      async delete(ad) { cagrilar.push(['delete', ad]); },
    },
    async fetch() {
      if (cevrimdisi) throw new Error('Bağlantı yok');
      return new Response('ağ');
    },
  });
  const istek = { url: 'https://okul.test/tekrar-kartlari/?a=1', method: 'GET' };
  function getir(request) {
    let sonuc;
    olaylar.fetch({ request, respondWith(yanit) { sonuc = yanit; } });
    return sonuc;
  }
  assert.equal(await (await getir(istek)).text(), 'ağ');
  cevrimdisi = true;
  assert.equal(await (await getir(istek)).text(), 'önbellek');
  assert.equal(getir({ ...istek, method: 'POST' }), undefined);
  assert.equal(getir({ ...istek, url: 'https://baska.test/' }), undefined);
  let aktivasyon;
  olaylar.activate({ waitUntil(soz) { aktivasyon = soz; } });
  await aktivasyon;
  assert.deepEqual(cagrilar, [['put', istek.url], ['delete', 'tekrar-kartlari-v0'], 'claim']);
});
