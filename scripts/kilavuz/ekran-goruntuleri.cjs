// Kılavuz ekran görüntülerini alır (yalnızca deneme verisi). Önkoşullar:
//  - Yerel Supabase (npx supabase start) + supabase/seed.sql, .env.local yerel adresleri gösterir, `npx next dev -p 3000` çalışır.
//  - Gerçek ad görünmesin diye ana yönetici deneme kullanıcısının adı "Selin Aksoy" yapılır; Yönetici rolü için
//    mudur@demo.local (Deniz Kurt, yonetici) kullanıcısı eklenir; ayarlarda marka "Fynda Health Clinic" yazılır.
// Kullanım: node scripts/kilavuz/ekran-goruntuleri.cjs <giris|ana|mudur|satis|berber|mobil>
// PNG çıktıları ../kilavuz/img altına yazılır; webp dönüşümü ve PDF için bkz. scripts/kilavuz/pdf.mjs.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Bağımsız CommonJS belgeleme aracı.
const { chromium } = require('playwright');
const B = 'http://localhost:3000', OUT = '/home/user/kilavuz/img/';
const M = 'b4dcb7ff-6edc-45bf-b327-073bff75843c', IO = '1bb4cdb9-7a1a-4bd2-b1d2-563ec1db8f80';
async function login(ctx, u) {
  const p = await ctx.newPage();
  await p.goto(B + '/giris'); await p.fill('input[name=eposta]:visible', u); await p.fill('input[name=sifre]:visible', 'Demo12345!');
  await Promise.all([p.waitForURL(u => !u.pathname.startsWith('/giris'), { timeout: 60000 }), p.click('button[type=submit]:visible')]);
  return p;
}
async function shot(p, path, name, opts = {}) {
  if (path) { await p.goto(B + path, { waitUntil: 'networkidle', timeout: 120000 }); }
  await p.waitForTimeout(opts.wait || 1200);
  if (opts.act) { await opts.act(p); await p.waitForTimeout(900); }
  await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(()=>{});
  await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (n.nodeValue.includes('localhost:3000')) n.nodeValue = n.nodeValue.replace(/http:\/\/localhost:3000/g, 'https://www.fyndahealthclinic.com');
    document.querySelectorAll('input').forEach(i => { if (i.value.includes('localhost:3000')) i.value = i.value.replace(/http:\/\/localhost:3000/g, 'https://www.fyndahealthclinic.com'); }); }).catch(()=>{});
  await p.screenshot({ path: OUT + name + '.png', fullPage: !!opts.full });
  console.log('ok', name);
}
const tryClick = async (p, txt) => { const l = p.getByText(txt, { exact: true }).locator('visible=true').first(); await l.click({ timeout: 8000 }); };
(async () => {
  const b = await chromium.launch();
  const job = process.argv[2];
  const vp = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'tr-TR' };
  try {
  if (job === 'giris') {
    const ctx = await b.newContext(vp); const p = await ctx.newPage();
    await shot(p, '/giris', 'giris');
    await shot(p, '/basvuru/3b569872df', 'qr-basvuru');
    await shot(p, null, 'qr-norwood', { act: q => q.getByText('Erkek', { exact: true }).first().click() });
  }
  if (job === 'ana') {
    const ctx = await b.newContext(vp); const p = await login(ctx, 'yonetici@demo.local');
    const L = [['/', 'ana-sayfa'], ['/is-ortaklari', 'is-ortaklari'], ['/is-ortaklari/' + IO, 'is-ortagi-karti'], ['/musteri-adaylari', 'adaylar'], ['/musteriler', 'hastalar'],
      ['/musteriler/' + M, 'hasta-karti'], ['/satis-yonetimi', 'satis'], ['/teklif-ve-odemeler', 'teklifler'], ['/teklif-ve-odemeler/tahsilatlar', 'tahsilatlar'],
      ['/randevular', 'randevular'], ['/gorevler', 'gorevler'], ['/komisyonlar', 'komisyonlar'], ['/raporlar', 'raporlar'], ['/kullanicilar', 'kullanicilar'],
      ['/kullanicilar/yetkiler', 'yetkiler'], ['/ayarlar', 'ayarlar'], ['/bildirimler', 'bildirimler'], ['/destek', 'destek'], ['/kullanim-kilavuzu', 'kilavuz-sayfa']];
    for (const [u, n] of L) { try { await shot(p, u, n); } catch (e) { console.log('ERR', n, e.message.split('\n')[0]); } }
    const modals = [['/musteriler', 'm-yeni-hasta', 'Yeni Hasta'], ['/teklif-ve-odemeler', 'm-yeni-teklif', 'Yeni Teklif'], ['/randevular', 'm-yeni-randevu', 'Yeni Randevu'],
      ['/gorevler', 'm-yeni-gorev', 'Yeni Görev'], ['/teklif-ve-odemeler/tahsilatlar', 'm-tahsilat', 'Yeni Tahsilat Kaydı'], ['/kullanicilar', 'm-yeni-kullanici', 'Yeni Kullanıcı'],
      ['/is-ortaklari', 'm-yeni-ortak', 'Yeni İş Ortağı'], ['/musteriler/' + M, 'm-gorusme', 'Görüşme Ekle']];
    for (const [u, n, t] of modals) { try { await shot(p, u, n, { act: q => tryClick(q, t) }); } catch (e) { console.log('ERR', n, e.message.split('\n')[0]); } }
    try { await shot(p, '/', 'profil-menu', { act: q => q.locator('summary[aria-label]:visible').first().click() }); } catch (e) { console.log('ERR profil', e.message.split('\n')[0]); }
    try { await shot(p, '/', 'bildirim-panel', { act: q => q.getByRole('button', { name: /Bildirimler/ }).first().click() }); } catch (e) { console.log('ERR bild', e.message.split('\n')[0]); }
  }
  if (job === 'mudur') { const ctx = await b.newContext(vp); const p = await login(ctx, 'mudur@demo.local'); await shot(p, '/', 'yonetici-ana'); await shot(p, '/kullanicilar', 'yonetici-kullanicilar'); }
  if (job === 'satis') { const ctx = await b.newContext(vp); const p = await login(ctx, 'satis@demo.local'); await shot(p, '/', 'satis-ana'); await shot(p, '/musteri-adaylari', 'satis-adaylar'); await shot(p, '/gorevler', 'satis-gorevler'); }
  if (job === 'berber') { const ctx = await b.newContext(vp); const p = await login(ctx, 'berber@demo.local'); await shot(p, '/', 'berber-ana');
    await shot(p, '/', 'berber-ana-tam', { full: true });
    try { await shot(p, '/', 'm-berber-yonlendir', { act: q => tryClick(q, 'Hasta Yönlendir') }); } catch (e) { console.log('ERR', e.message.split('\n')[0]); } }
  if (job === 'mobil') { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR', isMobile: true, hasTouch: true });
    const p = await login(ctx, 'yonetici@demo.local'); await shot(p, '/', 'mobil-ana'); await shot(p, '/randevular', 'mobil-randevular');
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR', isMobile: true, hasTouch: true });
    const q = await login(c2, 'berber@demo.local'); await shot(q, '/', 'mobil-berber'); }
  } catch (e) { console.log('FATAL', e.message); }
  await b.close();
})();
