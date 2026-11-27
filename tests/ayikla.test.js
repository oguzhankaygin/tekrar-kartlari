import test from 'node:test';
import assert from 'node:assert/strict';
import { kartAyikla } from '../docs/lib/ayikla.js';
import { ornekler } from '../docs/lib/ornekler.js';

const yuzler = (metin, secenek) => kartAyikla(metin, secenek).map(k => [k.on, k.arka]);

test('Tanım ayraçları ve listeler çalışır; URL, saat ve uzun terim elenir', () => {
  assert.deepEqual(yuzler('- İz: belirti\n**Kök** — başlangıç\n1. Dal - uzantı'), [
    ['İz', 'belirti'], ['Kök', 'başlangıç'], ['Dal', 'uzantı'],
  ]);
  assert.deepEqual(yuzler('https://a.test\n10:30\n10: 30\n10:30 - ders\nBir iki üç dört beş altı yedi: uzun\n: boş'), []);
});

test('Soru satırı ve iki dilde açık soru-cevap çiftleri', () => {
  assert.deepEqual(yuzler('Kim?\n\n- Ada\nS: Ne?\nC: Kitap\nQ: Where?\nA: Here'), [
    ['Kim?', 'Ada'], ['Ne?', 'Kitap'], ['Where?', 'Here'],
  ]);
  assert.deepEqual(yuzler('Kim?\nNerede?\n## Başlık\nS: Kaç?\nA: Üç\nQ: When?\nC: Bugün\nC: Yalnız'), []);
});

test('Başlık kartı ilk paragrafı ve başlık hiyerarşisini kullanır', () => {
  const kartlar = kartAyikla('# Ana\r\nGiriş metni\r\n## Alt\r\n\r\nİlk satır.\r\nDevam.\r\n\r\nİkinci paragraf.\r\n### Derin\r\n- Boş\r\n## Diğer\r\n- Terim: tanım');
  assert.deepEqual(kartlar.map(({ on, arka, satir, etiketler }) => [on, arka, satir, etiketler]), [
    ['Alt nedir?', 'İlk satır. Devam.', 3, ['Ana', 'Alt']],
    ['Terim', 'tanım', 12, ['Ana', 'Diğer']],
  ]);
});

test('Her cloze ayrı kart; boş, eksik veya kod bloğu içindeki ifadeler elenir', () => {
  assert.deepEqual(yuzler('Bir {{iki}}, bir {{üç}}.\n{{ }} ve {{eksik\n~~~js\n{{kapalı}}\n~~~'), [
    ['Bir […], bir üç.', 'iki'], ['Bir iki, bir […].', 'üç'],
  ]);
});

test('Terim çifti, ters yön seçeneği ve geçersiz çiftler', () => {
  assert.deepEqual(yuzler('Ağaç (Tree)'), [['Ağaç', 'Tree']]);
  assert.deepEqual(yuzler('Ağaç (Tree)\nParantez (42)\nİç içe (a (b))', { ikiYonlu: true }), [
    ['Ağaç', 'Tree'], ['Tree', 'Ağaç'],
  ]);
});

test('Yinelenen yüzler, etiketler ve kararlı kimlik', () => {
  const [kart] = kartAyikla('# Bir\nA: yanıt\nIşık: enerji\n# İki\nIşık: enerji');
  assert.deepEqual(kart.etiketler, ['Bir', 'İki']);
  assert.equal(kart.satir, 3);
  assert.equal(kartAyikla('\nIşık: enerji')[0].id, kart.id);
  assert.equal(kartAyikla('Işık: enerji\nIşık: enerji').length, 1);
});

test('İki örnek de bütün desenlere kart üretir', () => {
  for (const notlar of Object.values(ornekler)) {
    assert.equal(kartAyikla(notlar, { ikiYonlu: true }).length, 11);
  }
});
