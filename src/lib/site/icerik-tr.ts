import type { SiteMetinleri } from "./tipler";

/**
 * Türkçe site metinleri.
 * Sağlık hizmeti tanıtım kuralları gereği: fiyat, indirim, "ücretsiz", "en iyi", "garanti", önce-sonra
 * fotoğrafı ve hasta yorumu kullanılmaz; metinler bilgilendirme amaçlıdır ve kesin bilgi için hekim
 * muayenesine yönlendirir.
 */
export const TR: SiteMetinleri = {
  dilAdi: "Türkçe",
  digerDil: "English",
  anaSayfa: {
    baslik: "Saç Ekimi, Burun, Meme, Diş ve Obezite Tedavileri | İstanbul",
    aciklama:
      "İstanbul'da saç ekimi, burun estetiği, meme estetiği, diş tedavileri ve obezite cerrahisi hakkında bilgi alın, hekim ön değerlendirmesi için başvurun.",
    h1: "İstanbul'da saç ekimi ve estetik tedaviler",
    giris:
      "Saç ekimi, burun estetiği, meme estetiği, diş tedavileri ve obezite cerrahisi hakkında süreç, hazırlık ve iyileşme bilgilerini bu sayfalarda bulabilirsiniz. Başvurunuz hekim tarafından değerlendirilir; size uygun bir tedavi olup olmadığına muayene sonrasında birlikte karar verilir.",
    bolumler: [
      {
        baslik: "Süreç nasıl işler?",
        liste: [
          "Başvuru: Formu doldurur, isterseniz fotoğraf eklersiniz.",
          "Ön değerlendirme: Bilgileriniz ilgili branş hekimine iletilir, sizinle iletişime geçilir.",
          "Muayene ve planlama: Yüz yüze muayenede tedavi seçenekleri, riskler ve süreç anlatılır.",
          "Tedavi ve takip: İşlem sonrası kontroller ve bakım talimatları ile süreç takip edilir.",
        ],
      },
      {
        baslik: "Yurt dışından gelen hastalar",
        paragraflar: [
          "Yurt dışından gelen hastalar için randevu planlaması, Türkçe ve İngilizce iletişim ve kontrol takvimi önceden paylaşılır. Seyahat öncesinde hekimin istediği tetkikler ve ilaç kullanımı hakkında bilgi verilir.",
        ],
      },
    ],
  },
  menu: { anaSayfa: "Ana Sayfa", tedaviler: "Tedaviler", iletisim: "İletişim", personel: "Personel Girişi" },
  basvuru: "Ön değerlendirme başvurusu",
  basvuruAciklama:
    "Formu doldurun; bilgileriniz ilgili hekim tarafından incelensin ve size dönüş yapılsın. Kesin tanı ve tedavi planı yüz yüze muayene ile belirlenir.",
  ara: "Bizi arayın",
  sssBaslik: "Sık sorulan sorular",
  digerTedaviler: "Diğer tedaviler",
  detayliBilgi: "Detaylı bilgi",
  uyari:
    "Bu sayfadaki bilgiler genel bilgilendirme amaçlıdır, tıbbi tavsiye yerine geçmez. Her tedavinin riskleri vardır ve sonuçlar kişiden kişiye değişir. Size uygun tedaviye hekim muayenesi sonrasında karar verilir.",
  iletisimBaslik: "İletişim",
  iletisimAciklama: "Sorularınız ve randevu için bize ulaşabilirsiniz.",
  adres: "Adres",
  telefon: "Telefon",
  eposta: "E-posta",
  calismaSaatleri: "Çalışma saatleri",
  gizlilik: "Gizlilik Politikası ve KVKK",
  haklar: "Tüm hakları saklıdır.",
  kategoriler: {
    sac: {
      ad: "Saç Ekimi",
      baslik: "Saç Ekimi İstanbul: FUE, DHI, Sakal ve Kaş Ekimi",
      aciklama:
        "Saç ekimi nedir, kimlere uygundur, FUE ve DHI teknikleri arasındaki farklar, işlem günü ve iyileşme süreci. İstanbul'da saç ekimi için ön değerlendirme başvurusu.",
      h1: "Saç ekimi",
      giris:
        "Saç ekimi, genetik olarak dökülmeye dirençli olan ense ve yan bölgelerden alınan saç köklerinin (greft) seyrelmiş ya da açılmış bölgelere yerleştirilmesidir. Saç, sakal, bıyık ve kaş bölgelerine uygulanabilir. Uygunluk; saç dökülmesinin derecesi, donör bölgenin yoğunluğu, yaş ve genel sağlık durumuna göre hekim tarafından belirlenir.",
      islemAdi: "Saç ekimi (folliküler ünite nakli)",
      islemTuru: "SurgicalProcedure",
      vucutBolgesi: "Saçlı deri",
      bolumler: [
        {
          baslik: "Saç ekimi kimlere uygulanabilir?",
          liste: [
            "Erkek tipi saç dökülmesi (androgenetik alopesi) olanlar",
            "Saç çizgisi geriye çekilmiş ya da tepe bölgesi açılmış olanlar",
            "Yeterli donör bölge yoğunluğuna sahip olanlar",
            "Kaş, sakal veya bıyıkta seyreklik ya da yara izi olanlar",
          ],
          paragraflar: [
            "Dökülmenin hâlâ hızlı ilerlediği genç yaşlarda, bazı deri hastalıklarında ya da donör bölge yetersizse saç ekimi önerilmeyebilir. Bu durumda ilaç veya diğer tedavi seçenekleri hekim tarafından değerlendirilir.",
          ],
        },
        {
          baslik: "FUE ve DHI teknikleri",
          paragraflar: [
            "FUE (Folliküler Ünite Ekstraksiyonu) tekniğinde greftler mikro motor ve ince uçlarla tek tek alınır, ekim bölgesinde açılan kanallara yerleştirilir. Geniş alanlarda sık tercih edilir.",
            "DHI (Direkt Saç Ekimi) tekniğinde greftler implanter adı verilen kalem benzeri bir aletle kanal açma ve yerleştirme aynı anda yapılarak ekilir. Saç çizgisi ve sık ekim istenen küçük alanlarda tercih edilebilir.",
            "Hangi tekniğin uygun olduğu; açıklık alanı, saç yapısı ve donör kapasitesine göre muayenede belirlenir.",
          ],
        },
        {
          baslik: "İşlem günü",
          liste: [
            "Saç çizgisi ve ekim alanı birlikte planlanır, fotoğraflar çekilir.",
            "Lokal anestezi uygulanır; işlem sırasında hasta uyanıktır.",
            "Greftler alınır, ayrıştırılır ve ekim bölgesine yerleştirilir.",
            "İşlem, ekilecek greft sayısına göre genellikle birkaç saat sürer.",
          ],
        },
        {
          baslik: "İyileşme ve sonuç süreci",
          paragraflar: [
            "İlk yıkama genellikle işlemden sonraki günlerde hekimin tarif ettiği şekilde yapılır. Ekim bölgesindeki kabuklanma çoğunlukla 10–15 gün içinde dökülür.",
            "Ekilen saçların bir kısmı ilk haftalarda dökülebilir (şok dökülme); bu süreç beklenen bir durumdur. Yeni saç çıkışı genellikle 3. aydan itibaren başlar, nihai görünüm 12–18 ay içinde değerlendirilir. Sonuç kişiden kişiye değişir.",
          ],
        },
        {
          baslik: "Olası riskler",
          paragraflar: [
            "Geçici şişlik, kızarıklık, hassasiyet, uyuşma, kaşıntı ve folikülit (kıl kökü iltihabı) görülebilir. Nadiren enfeksiyon veya beklenenden düşük tutma oranı yaşanabilir. Riskler muayenede ayrıntılı olarak anlatılır.",
          ],
        },
      ],
      sorular: [
        {
          soru: "Saç ekimi ağrılı mı?",
          cevap: "İşlem lokal anestezi altında yapılır. Anestezi uygulaması sırasında kısa süreli rahatsızlık hissedilebilir; sonrasında ağrı genellikle hekimin önerdiği ağrı kesicilerle kontrol edilir.",
        },
        {
          soru: "Kaç greft ekilmesi gerekir?",
          cevap: "Greft sayısı açıklık alanının büyüklüğüne, donör bölgenin yoğunluğuna ve istenen sıklığa göre değişir. Kesin sayı muayene ve saç analizi sonrasında belirlenir.",
        },
        {
          soru: "Ekilen saçlar kalıcı mı?",
          cevap: "Ense bölgesinden alınan kökler genetik olarak dökülmeye dirençlidir ve ekildiği yerde bu özelliğini çoğunlukla korur. Ancak ekim yapılmayan bölgelerdeki doğal saçlar dökülmeye devam edebilir.",
        },
        {
          soru: "İşe ne zaman dönebilirim?",
          cevap: "Masa başı işlere çoğu kişi birkaç gün içinde dönebilir. Ağır egzersiz, havuz, deniz ve güneşten korunma süreleri hekim tarafından ayrıca belirtilir.",
        },
        {
          soru: "Kadınlarda saç ekimi yapılır mı?",
          cevap: "Kadınlarda saç dökülmesinin nedeni farklı olabileceğinden önce nedenin araştırılması gerekir. Uygun durumlarda kadınlarda da saç ekimi planlanabilir.",
        },
      ],
    },
    burun: {
      ad: "Burun Estetiği",
      baslik: "Burun Estetiği (Rinoplasti) İstanbul: Süreç ve İyileşme",
      aciklama:
        "Burun estetiği (rinoplasti) nedir, açık ve kapalı teknik, nefes sorunları, ameliyat ve iyileşme süreci. İstanbul'da burun estetiği için hekim ön değerlendirmesine başvurun.",
      h1: "Burun estetiği (rinoplasti)",
      giris:
        "Burun estetiği (rinoplasti), burnun şeklini, boyutunu ve yüzle uyumunu değiştirmeye yönelik cerrahi bir işlemdir. Gerekli durumlarda burun içindeki eğrilik (septum deviasyonu) ve konka büyümesi gibi nefes almayı zorlaştıran sorunlar aynı ameliyatta düzeltilebilir (septorinoplasti).",
      islemAdi: "Rinoplasti",
      islemTuru: "SurgicalProcedure",
      vucutBolgesi: "Burun",
      bolumler: [
        {
          baslik: "Kimlere uygulanabilir?",
          liste: [
            "Burun kemerinden, burun ucunun düşüklüğünden veya genişliğinden rahatsız olanlar",
            "Burun yapısı nedeniyle nefes almakta zorlananlar",
            "Daha önce burun ameliyatı olmuş ve düzeltme (revizyon) ihtiyacı olanlar",
            "Yüz gelişimini tamamlamış, genel sağlık durumu ameliyata uygun olanlar",
          ],
        },
        {
          baslik: "Açık ve kapalı teknik",
          paragraflar: [
            "Kapalı teknikte kesiler burun deliklerinin içinden yapılır, dışarıda iz kalmaz. Açık teknikte burun delikleri arasındaki dokuya (kolumella) küçük bir kesi eklenir ve cerrah yapıları daha geniş görerek çalışır.",
            "Hangi tekniğin kullanılacağı; burnun yapısına, yapılacak değişikliğin kapsamına ve cerrahın değerlendirmesine göre belirlenir.",
          ],
        },
        {
          baslik: "Ameliyat ve iyileşme",
          paragraflar: [
            "Ameliyat genellikle genel anestezi altında yapılır ve süresi işlemin kapsamına göre değişir. İlk günlerde göz çevresinde şişlik ve morarma, burunda tıkanıklık hissi görülebilir.",
            "Burun üzerindeki atel çoğunlukla ilk hafta içinde çıkarılır. Belirgin şişlik ilk haftalarda azalır; burun ucundaki ödemin tamamen geçmesi ve son şeklin oturması bir yıla kadar sürebilir.",
          ],
        },
        {
          baslik: "Olası riskler",
          paragraflar: [
            "Kanama, enfeksiyon, uzun süren şişlik, his değişikliği, nefes almada güçlük ve şekilden memnun kalmama nedeniyle düzeltme ameliyatı gerekmesi gibi riskler vardır. Riskler ve beklentiler muayenede ayrıntılı olarak konuşulur.",
          ],
        },
      ],
      sorular: [
        {
          soru: "Burun estetiği kaç yaşında yapılabilir?",
          cevap: "Burun gelişiminin tamamlanması beklenir. Bu genellikle kızlarda 16–17, erkeklerde 17–18 yaş civarıdır; karar hekim muayenesine göre verilir.",
        },
        {
          soru: "Ameliyattan sonra ne zaman işe dönülür?",
          cevap: "Masa başı işlere çoğu kişi 7–10 gün içinde dönebilir. Ağır egzersiz ve gözlük kullanımı gibi kısıtlamaların süresi hekim tarafından belirtilir.",
        },
        {
          soru: "Burun estetiği nefes almayı etkiler mi?",
          cevap: "Nefes sorunu olan kişilerde bu sorunlar aynı ameliyatta ele alınabilir. Ameliyat öncesinde burun içi muayene edilerek nefes yolu değerlendirilir.",
        },
        {
          soru: "Fotoğrafla ön değerlendirme yapılabilir mi?",
          cevap: "Önden, yandan ve alttan çekilen fotoğraflar hekimin ilk değerlendirmesine yardımcı olur. Kesin plan yüz yüze muayene sonrasında yapılır.",
        },
      ],
    },
    gogus: {
      ad: "Meme Estetiği",
      baslik: "Meme Estetiği İstanbul: Büyütme, Dikleştirme, Küçültme",
      aciklama:
        "Meme büyütme, meme dikleştirme ve meme küçültme ameliyatları hakkında bilgi: kimlere uygulanır, ameliyat ve iyileşme süreci, riskler. İstanbul'da hekim ön değerlendirmesi.",
      h1: "Meme estetiği",
      giris:
        "Meme estetiği; meme büyütme, meme dikleştirme (mastopeksi) ve meme küçültme (redüksiyon mamoplasti) ameliyatlarını kapsar. Amaç memelerin boyutunu, şeklini ve simetrisini kişinin vücut yapısıyla uyumlu hâle getirmektir. Uygun yöntem muayene, ölçümler ve gerekli görüntüleme tetkikleri sonrasında belirlenir.",
      islemAdi: "Meme estetiği ameliyatları",
      islemTuru: "SurgicalProcedure",
      vucutBolgesi: "Meme",
      bolumler: [
        {
          baslik: "Meme büyütme",
          paragraflar: [
            "Meme büyütme genellikle silikon implantlarla yapılır. İmplantın boyutu, şekli ve yerleştirileceği plan (kas altı ya da kas üstü) göğüs kafesi ölçüleri ve doku yapısına göre seçilir. Bazı durumlarda kişinin kendi yağ dokusu ile hacim artırımı değerlendirilebilir.",
          ],
        },
        {
          baslik: "Meme dikleştirme",
          paragraflar: [
            "Doğum, emzirme, kilo değişimi veya yaşla birlikte sarkan memeler, fazla derinin alınması ve meme dokusunun yukarı taşınmasıyla dikleştirilir. Gerekirse implant ile birlikte uygulanabilir.",
          ],
        },
        {
          baslik: "Meme küçültme",
          paragraflar: [
            "Büyük memeler sırt, boyun ve omuz ağrısına, cilt tahrişine ve günlük yaşamda kısıtlamalara yol açabilir. Meme küçültme ameliyatında fazla meme dokusu ve deri alınarak meme daha küçük ve dik bir şekle getirilir.",
          ],
        },
        {
          baslik: "Ameliyat ve iyileşme",
          paragraflar: [
            "Ameliyatlar genel anestezi altında yapılır. İlk haftalarda hekimin önerdiği destekleyici sütyen kullanılır; ağır kaldırma ve yoğun egzersiz belirli bir süre kısıtlanır. Şişliğin azalması ve şeklin oturması birkaç ay sürebilir.",
          ],
        },
        {
          baslik: "Olası riskler",
          paragraflar: [
            "Kanama, enfeksiyon, iz oluşumu, meme başı hissinde değişiklik, asimetri ve implant kullanılan ameliyatlarda kapsül kontraktürü gibi riskler vardır. Ameliyat öncesi meme muayenesi ve yaşa göre görüntüleme tetkikleri istenebilir.",
          ],
        },
      ],
      sorular: [
        {
          soru: "Meme estetiği sonrasında emzirme mümkün mü?",
          cevap: "Kullanılan tekniğe göre değişir. Birçok kişide emzirme mümkündür; ancak özellikle meme küçültme ameliyatlarında emzirme etkilenebilir. Bu konu muayenede ayrıca değerlendirilir.",
        },
        {
          soru: "İmplantların değiştirilmesi gerekir mi?",
          cevap: "Meme implantları ömür boyu kalacak cihazlar olarak kabul edilmez. Düzenli kontroller önerilir; sorun olduğunda değişim gerekebilir.",
        },
        {
          soru: "Ne zaman işe dönebilirim?",
          cevap: "Masa başı işlere çoğu kişi 1–2 hafta içinde dönebilir. Fiziksel efor gerektiren işler için süre daha uzundur ve hekim tarafından belirtilir.",
        },
        {
          soru: "Fotoğraf göndermem gerekiyor mu?",
          cevap: "Ön değerlendirme için fotoğraf zorunlu değildir. Gizliliğiniz için değerlendirme yüz yüze muayenede yapılabilir.",
        },
      ],
    },
    dis: {
      ad: "Diş Tedavileri",
      baslik: "Diş Tedavileri İstanbul: İmplant, Zirkonyum, Gülüş Tasarımı",
      aciklama:
        "Diş implantı, zirkonyum kaplama, lamina, gülüş tasarımı ve diş beyazlatma hakkında bilgi: tedavi süreci, seans sayısı ve bakım. İstanbul'da diş hekimi ön değerlendirmesi.",
      h1: "Diş tedavileri ve gülüş tasarımı",
      giris:
        "Eksik dişlerin tamamlanması, renk ve şekil bozukluklarının düzeltilmesi ve dişlerin işlevinin geri kazandırılması için implant, zirkonyum kaplama, lamina, beyazlatma ve gülüş tasarımı gibi tedaviler uygulanır. Tedavi planı ağız içi muayene ve gerekli röntgen ya da tomografi incelemesi sonrasında diş hekimi tarafından hazırlanır.",
      islemAdi: "Diş implantı ve estetik diş tedavileri",
      islemTuru: "SurgicalProcedure",
      vucutBolgesi: "Ağız ve dişler",
      bolumler: [
        {
          baslik: "Diş implantı",
          paragraflar: [
            "İmplant, eksik diş bölgesine çene kemiğine yerleştirilen titanyum bir vida ve bunun üzerine yapılan protez dişten oluşur. Kemiğin implantla kaynaşması için genellikle birkaç aylık bir iyileşme süresi beklenir; kemik yetersizse ek işlemler gerekebilir.",
          ],
        },
        {
          baslik: "Zirkonyum kaplama ve lamina",
          paragraflar: [
            "Zirkonyum kaplamalar, metal altyapı içermeyen, doğal diş rengine yakın kronlardır. Lamina (yaprak porselen) ise dişin ön yüzüne yapıştırılan ince porselen tabakalardır ve genellikle daha az diş aşındırması gerektirir.",
            "Hangisinin uygun olduğu; dişlerin durumu, kapanış ve beklentilere göre diş hekimi tarafından belirlenir.",
          ],
        },
        {
          baslik: "Gülüş tasarımı ve beyazlatma",
          paragraflar: [
            "Gülüş tasarımında diş boyu, rengi, şekli ve diş eti çizgisi yüz oranlarıyla birlikte planlanır. Diş beyazlatma ise sağlıklı dişlerin rengini açmaya yönelik, hekim kontrolünde uygulanan bir işlemdir.",
          ],
        },
        {
          baslik: "Tedavi süreci",
          liste: [
            "Muayene, röntgen veya tomografi ile tedavi planı",
            "Gerekli ise diş eti ve kanal tedavileri",
            "Ölçü veya dijital tarama, prova ve uygulama",
            "Kontrol randevuları ve bakım önerileri",
          ],
        },
      ],
      sorular: [
        {
          soru: "Diş tedavisi kaç seansta tamamlanır?",
          cevap: "Tedavinin türüne göre değişir. Kaplama ve lamina tedavileri genellikle birkaç seansta tamamlanırken implant tedavilerinde kemik iyileşmesi için aylar süren bir bekleme olabilir.",
        },
        {
          soru: "İmplant tedavisi ağrılı mı?",
          cevap: "İşlem lokal anestezi altında yapılır. Sonrasında birkaç gün hassasiyet ve şişlik görülebilir; hekimin önerdiği ilaçlarla kontrol edilir.",
        },
        {
          soru: "Zirkonyum kaplamalar ne kadar dayanır?",
          cevap: "Dayanıklılık ağız hijyeni, diş sıkma veya gıcırdatma alışkanlığı ve düzenli kontrollere bağlıdır. Hekim, bakım ve kontrol aralıklarını size ayrıca anlatır.",
        },
        {
          soru: "Yurt dışından gelerek tedavi olabilir miyim?",
          cevap: "Evet, ancak bazı tedaviler birden fazla ziyaret gerektirebilir. Seyahat planı, tedavi planı netleştikten sonra hekimle birlikte yapılmalıdır.",
        },
      ],
    },
    obezite: {
      ad: "Obezite Cerrahisi",
      baslik: "Obezite Cerrahisi İstanbul: Tüp Mide, Gastrik Bypass",
      aciklama:
        "Tüp mide (sleeve gastrektomi), gastrik bypass ve mide balonu hakkında bilgi: kimlere uygun, ameliyat öncesi değerlendirme, iyileşme ve beslenme takibi. İstanbul'da hekim ön değerlendirmesi.",
      h1: "Obezite ve metabolik cerrahi",
      giris:
        "Obezite cerrahisi, diyet ve egzersizle kalıcı kilo kaybı sağlanamayan ve obeziteye bağlı sağlık sorunları olan kişilerde uygulanan ameliyatları kapsar. En sık uygulanan yöntemler tüp mide (sleeve gastrektomi) ve gastrik bypass ameliyatlarıdır. Uygunluk, vücut kitle indeksi (VKİ), eşlik eden hastalıklar ve ayrıntılı ön değerlendirme ile belirlenir.",
      islemAdi: "Bariatrik (obezite) cerrahi",
      islemTuru: "SurgicalProcedure",
      vucutBolgesi: "Mide",
      bolumler: [
        {
          baslik: "Kimlere uygulanabilir?",
          liste: [
            "Vücut kitle indeksi 40 ve üzerinde olanlar",
            "VKİ 35 ve üzerinde olup diyabet, hipertansiyon, uyku apnesi gibi obeziteye bağlı hastalığı olanlar",
            "Uygun durumlarda, hekim değerlendirmesiyle daha düşük VKİ değerlerinde metabolik hastalığı olanlar",
          ],
          paragraflar: [
            "Ameliyat kararı; genel cerrah, iç hastalıkları, beslenme ve gerektiğinde psikiyatri değerlendirmesi ile birlikte verilir.",
          ],
        },
        {
          baslik: "Tüp mide ve gastrik bypass",
          paragraflar: [
            "Tüp mide ameliyatında midenin büyük bir kısmı laparoskopik (kapalı) yöntemle çıkarılarak mide tüp şekline getirilir. Gastrik bypass ameliyatında küçük bir mide cebi oluşturulur ve ince bağırsağa bağlanarak besinlerin izlediği yol değiştirilir.",
            "Mide balonu ise ameliyatsız, endoskopik olarak yerleştirilen ve belirli bir süre sonra çıkarılan geçici bir yöntemdir.",
          ],
        },
        {
          baslik: "Ameliyat öncesi ve sonrası",
          paragraflar: [
            "Ameliyat öncesinde kan tetkikleri, endoskopi, görüntüleme ve anestezi değerlendirmesi yapılır. Ameliyattan sonra sıvı gıdalarla başlayan ve aşamalı ilerleyen bir beslenme programı uygulanır.",
            "Kalıcı sonuç için beslenme alışkanlıklarının değişmesi, düzenli fiziksel aktivite, vitamin desteği ve uzun süreli kontroller gereklidir.",
          ],
        },
        {
          baslik: "Olası riskler",
          paragraflar: [
            "Kanama, kaçak, enfeksiyon, pıhtı oluşumu, reflü, vitamin ve mineral eksiklikleri ile yeniden kilo alma gibi riskler bulunur. Riskler ameliyat öncesi ayrıntılı olarak konuşulur.",
          ],
        },
      ],
      sorular: [
        {
          soru: "Vücut kitle indeksimi nasıl hesaplarım?",
          cevap: "Kilonuzun (kg), boyunuzun (metre) karesine bölünmesiyle hesaplanır. Örneğin 1,70 m boyunda ve 110 kg olan birinin VKİ değeri yaklaşık 38'dir.",
        },
        {
          soru: "Hastanede ne kadar kalınır?",
          cevap: "Ameliyat türüne ve iyileşme durumuna göre değişir; çoğu hasta birkaç gün hastanede takip edilir.",
        },
        {
          soru: "Ameliyattan sonra ne kadar kilo verilir?",
          cevap: "Kilo kaybı kişiden kişiye değişir ve beslenme ile yaşam tarzı değişikliklerine bağlıdır. Hekiminiz size gerçekçi beklentiler hakkında bilgi verir.",
        },
        {
          soru: "Ameliyat sonrası takip nasıl yapılır?",
          cevap: "Belirli aralıklarla hekim ve diyetisyen kontrolleri, kan tetkikleri ve vitamin takibi yapılır. Takip süreci uzun vadelidir.",
        },
      ],
    },
  },
};
