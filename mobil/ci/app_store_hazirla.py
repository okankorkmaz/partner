#!/usr/bin/env python3
"""App Store Connect'te Fynda CRM'in App Store sayfasını gönderime hazırlar.

Codemagic'te IPA derlendikten sonra, yayın (publishing) adımından önce çalışır.
App Store Connect API anahtarını Codemagic entegrasyonunun ortam
değişkenlerinden alır. Kullanıcının elle girdiği değerlerin üzerine yazmaz:
metin alanlarını yalnızca boşsa doldurur. Her adım bağımsızdır; biri hata
verirse kaydedilir ve diğerleri yine denenir.

Yapılanlar: kategori (İş / Tıp), yaş derecelendirmesi (hepsi Yok, 4+),
içerik hakları beyanı, gizlilik politikası URL'si, ücretsiz fiyat ve tüm
ülkelerde satış, sürüm adı ve telif, eksik mağaza metinleri.
Derlemeyi sürüme bağlama ve incelemeye gönderme Codemagic'in
`submit_to_app_store` yayın adımıyla yapılır.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

import jwt  # pyjwt[crypto]

BUNDLE_ID = "com.fyndahealthclinic.crm"
SURUM = os.environ.get("SURUM_ADI", "1.0.0")
API = "https://api.appstoreconnect.apple.com"

GIZLILIK_URL = "https://www.fyndahealthclinic.com/gizlilik"
DESTEK_URL = "https://www.fyndahealthclinic.com"
TELIF = "2026 Fynda Health Clinic"
ALT_BASLIK = "Saç ekimi kliniği yönetimi"
TANITIM = "Hasta adayları, randevular, teklifler ve iş ortağı komisyonları tek uygulamada."
ANAHTAR_KELIMELER = "saç ekimi,klinik,crm,hasta,randevu,teklif,komisyon,iş ortağı,berber,yönetim"
ACIKLAMA = """Fynda CRM, saç ekimi kliniğimizin ekibi ve iş ortakları için hazırlanmış kurum içi yönetim uygulamasıdır.

• Hasta adaylarını ortak havuzdan sahiplenin, satış aşamalarını takip edin
• Randevuları ve görevleri takvim üzerinden yönetin
• Teklif, kapora ve tahsilat kayıtlarını tek yerde tutun
• İş ortakları yönlendirdikleri hastaları ve komisyon hak edişlerini izlesin
• Yeni görev, randevu ve tahsilat bildirimlerini telefonunuzda alın
• Her kullanıcı yalnızca yetkisi dâhilindeki bilgileri görür

Hesaplar klinik yöneticisi tarafından açılır; uygulama üzerinden kayıt olunamaz."""

# Yaş derecelendirmesi: her soruya "Yok". Apple yeni soru ekleyip eskisini
# kaldırabildiği için tanınmayan alanlar istekten çıkarılıp yeniden denenir.
YAS_SECIM = [
    "alcoholTobaccoOrDrugUseOrReferences", "contests", "gamblingSimulated",
    "gunsOrOtherWeapons", "horrorOrFearThemes", "matureOrSuggestiveThemes",
    "medicalOrTreatmentInformation", "profanityOrCrudeHumor",
    "sexualContentGraphicAndNudity", "sexualContentOrNudity",
    "violenceCartoonOrFantasy", "violenceRealistic",
    "violenceRealisticProlongedGraphicOrSadistic",
]
YAS_EVET_HAYIR = [
    "gambling", "unrestrictedWebAccess", "lootBox", "advertising",
    "ageAssurance", "healthOrWellnessTopics", "messagingAndChat",
    "parentalControls", "userGeneratedContent",
]

hatalar = []


def _ozel_anahtar():
    """Codemagic CLI'ın kabul ettiği biçimlerin hepsini okur: düz PEM, kaçışlı
    \\n, "@file:" / "@env:" öneki, dosya yolu, başlıksız base64 gövde ya da
    ~/private_keys/AuthKey_<KEY_ID>.p8 dosyası."""
    kimlik = os.environ.get("APP_STORE_CONNECT_KEY_IDENTIFIER", "")
    ham = os.environ.get("APP_STORE_CONNECT_PRIVATE_KEY", "").strip()
    for _ in range(3):
        if ham.startswith("@env:"):
            ham = os.environ.get(ham[5:], "").strip()
        elif ham.startswith("@file:"):
            with open(os.path.expanduser(ham[6:])) as f:
                ham = f.read().strip()
        elif ham and "\n" not in ham and "-----" not in ham and os.path.isfile(os.path.expanduser(ham)):
            with open(os.path.expanduser(ham)) as f:
                ham = f.read().strip()
        else:
            break
    if not ham:
        for dizin in ("private_keys", "~/private_keys", "~/.private_keys",
                      "~/.appstoreconnect/private_keys"):
            yol = os.path.join(os.path.expanduser(dizin), f"AuthKey_{kimlik}.p8")
            if os.path.isfile(yol):
                with open(yol) as f:
                    ham = f.read().strip()
                break
    ham = ham.strip().strip('"').strip("'").replace("\\r", "").replace("\\n", "\n").replace("\r", "")
    govde = ham
    for satir in ("-----BEGIN PRIVATE KEY-----", "-----END PRIVATE KEY-----",
                  "-----BEGIN EC PRIVATE KEY-----", "-----END EC PRIVATE KEY-----"):
        govde = govde.replace(satir, "")
    govde = "".join(govde.split())
    if not govde:
        raise RuntimeError("App Store Connect özel anahtarı bulunamadı")
    tur = "EC PRIVATE KEY" if "EC PRIVATE KEY" in ham else "PRIVATE KEY"
    satirlar = [govde[i:i + 64] for i in range(0, len(govde), 64)]
    return f"-----BEGIN {tur}-----\n" + "\n".join(satirlar) + f"\n-----END {tur}-----\n"


def jeton():
    anahtar = _ozel_anahtar()
    simdi = int(time.time())
    return jwt.encode(
        {"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": simdi,
         "exp": simdi + 1100, "aud": "appstoreconnect-v1"},
        anahtar, algorithm="ES256",
        headers={"kid": os.environ["APP_STORE_CONNECT_KEY_IDENTIFIER"], "typ": "JWT"},
    )


class ApiHatasi(Exception):
    def __init__(self, durum, govde):
        super().__init__(f"HTTP {durum}: {govde[:1500]}")
        self.durum = durum
        self.govde = govde


def istek(yontem, yol, govde=None):
    url = yol if yol.startswith("http") else API + yol
    veri = json.dumps(govde).encode() if govde is not None else None
    r = urllib.request.Request(url, data=veri, method=yontem, headers={
        "Authorization": "Bearer " + jeton(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=60) as yanit:
            metin = yanit.read().decode()
            return json.loads(metin) if metin else {}
    except urllib.error.HTTPError as e:
        raise ApiHatasi(e.code, e.read().decode(errors="replace"))


def adim(ad):
    def sarici(f):
        def calistir(*a, **k):
            print(f"\n== {ad}")
            try:
                f(*a, **k)
            except Exception as e:  # noqa: BLE001
                print(f"!! {ad} başarısız: {e}")
                hatalar.append(ad)
        return calistir
    return sarici


def uygulama():
    d = istek("GET", f"/v1/apps?filter[bundleId]={BUNDLE_ID}")["data"]
    if not d:
        sys.exit(f"App Store Connect'te {BUNDLE_ID} uygulaması yok")
    print("Uygulama:", d[0]["id"], d[0]["attributes"]["name"])
    return d[0]


def duzenlenebilir_app_info(app_id):
    bilgiler = istek("GET", f"/v1/apps/{app_id}/appInfos")["data"]
    for b in bilgiler:
        durum = b["attributes"].get("appStoreState") or b["attributes"].get("state")
        if durum in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED",
                     "METADATA_REJECTED", "WAITING_FOR_REVIEW", None):
            return b
    return bilgiler[0]


def duzenlenebilir_surum(app_id):
    d = istek("GET", f"/v1/apps/{app_id}/appStoreVersions?filter[platform]=IOS"
                     "&filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,"
                     "REJECTED,METADATA_REJECTED")["data"]
    return d[0] if d else None


@adim("Kategori: İş / Tıp")
def kategori(app_info):
    istek("PATCH", f"/v1/appInfos/{app_info['id']}", {"data": {
        "type": "appInfos", "id": app_info["id"], "relationships": {
            "primaryCategory": {"data": {"type": "appCategories", "id": "BUSINESS"}},
            "secondaryCategory": {"data": {"type": "appCategories", "id": "MEDICAL"}},
        }}})
    print("ok")


@adim("Yaş derecelendirmesi: hepsi Yok (4+)")
def yas(app_info):
    d = istek("GET", f"/v1/appInfos/{app_info['id']}/ageRatingDeclaration")["data"]
    alanlar = {a: "NONE" for a in YAS_SECIM}
    alanlar.update({a: False for a in YAS_EVET_HAYIR})
    mevcut = d.get("attributes", {})
    for anahtar, deger in mevcut.items():  # API'nin bildiği ama listede olmayanlar
        if anahtar not in alanlar and deger is None:
            print("Bilinmeyen boş alan (atlandı):", anahtar)
    for _ in range(len(alanlar) + 1):
        try:
            istek("PATCH", f"/v1/ageRatingDeclarations/{d['id']}", {"data": {
                "type": "ageRatingDeclarations", "id": d["id"], "attributes": alanlar}})
            print("ok:", ", ".join(sorted(alanlar)))
            return
        except ApiHatasi as e:
            kaldir = None
            try:
                for h in json.loads(e.govde).get("errors", []):
                    isaret = (h.get("source") or {}).get("pointer", "")
                    ad = isaret.rsplit("/", 1)[-1]
                    if ad in alanlar:
                        kaldir = ad
                        break
                    for a in alanlar:
                        if a in (h.get("detail") or ""):
                            kaldir = a
                            break
                    if kaldir:
                        break
            except ValueError:
                pass
            if not kaldir:
                raise
            print("API bu alanı kabul etmedi, çıkarıldı:", kaldir)
            alanlar.pop(kaldir)
    raise RuntimeError("yaş derecelendirmesi kaydedilemedi")


@adim("İçerik hakları beyanı")
def icerik_haklari(app):
    if app["attributes"].get("contentRightsDeclaration"):
        print("zaten girilmiş:", app["attributes"]["contentRightsDeclaration"])
        return
    istek("PATCH", f"/v1/apps/{app['id']}", {"data": {
        "type": "apps", "id": app["id"],
        "attributes": {"contentRightsDeclaration": "DOES_NOT_USE_THIRD_PARTY_CONTENT"}}})
    print("ok")


@adim("Gizlilik politikası URL'si ve alt başlık")
def app_info_metinleri(app_info):
    yerellestirmeler = istek("GET", f"/v1/appInfos/{app_info['id']}/appInfoLocalizations")["data"]
    for y in yerellestirmeler:
        a = y["attributes"]
        yeni = {}
        if not a.get("privacyPolicyUrl"):
            yeni["privacyPolicyUrl"] = GIZLILIK_URL
        if not a.get("subtitle") and a.get("locale", "").startswith("tr"):
            yeni["subtitle"] = ALT_BASLIK
        if yeni:
            istek("PATCH", f"/v1/appInfoLocalizations/{y['id']}", {"data": {
                "type": "appInfoLocalizations", "id": y["id"], "attributes": yeni}})
        print(a.get("locale"), "->", yeni or "değişiklik yok")


@adim("Fiyat: Ücretsiz")
def fiyat(app_id):
    try:
        mevcut = istek("GET", f"/v1/apps/{app_id}/appPriceSchedule?include=manualPrices")
        if mevcut.get("included"):
            print("fiyat zaten ayarlı")
            return
    except ApiHatasi as e:
        if e.durum != 404:
            raise
    noktalar = istek("GET", f"/v1/apps/{app_id}/appPricePoints?filter[territory]=USA&limit=200")["data"]
    ucretsiz = next(p for p in noktalar if float(p["attributes"]["customerPrice"]) == 0)
    istek("POST", "/v1/appPriceSchedules", {
        "data": {"type": "appPriceSchedules", "relationships": {
            "app": {"data": {"type": "apps", "id": app_id}},
            "baseTerritory": {"data": {"type": "territories", "id": "USA"}},
            "manualPrices": {"data": [{"type": "appPrices", "id": "${ucretsiz}"}]}}},
        "included": [{"type": "appPrices", "id": "${ucretsiz}", "attributes": {"startDate": None},
                      "relationships": {"appPricePoint": {"data": {
                          "type": "appPricePoints", "id": ucretsiz["id"]}}}}]})
    print("ok")


@adim("Satış: tüm ülkeler")
def ulkeler(app_id):
    try:
        mevcut = istek("GET", f"/v1/apps/{app_id}/appAvailabilityV2")
        if mevcut.get("data"):
            print("satış ülkeleri zaten ayarlı")
            return
    except ApiHatasi as e:
        if e.durum != 404:
            raise
    bolgeler = []
    url = "/v1/territories?limit=200"
    while url:
        s = istek("GET", url)
        bolgeler += [t["id"] for t in s["data"]]
        url = (s.get("links") or {}).get("next")
    istek("POST", "/v2/appAvailabilities", {
        "data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": True},
                 "relationships": {
                     "app": {"data": {"type": "apps", "id": app_id}},
                     "territoryAvailabilities": {"data": [
                         {"type": "territoryAvailabilities", "id": f"${{{t}}}"} for t in bolgeler]}}},
        "included": [{"type": "territoryAvailabilities", "id": f"${{{t}}}",
                      "attributes": {"available": True},
                      "relationships": {"territory": {"data": {"type": "territories", "id": t}}}}
                     for t in bolgeler]})
    print("ok:", len(bolgeler), "ülke")


@adim("Sürüm adı ve telif")
def surum_bilgisi(surum):
    a = surum["attributes"]
    yeni = {}
    if a.get("versionString") != SURUM:
        yeni["versionString"] = SURUM
    if not a.get("copyright"):
        yeni["copyright"] = TELIF
    if yeni:
        istek("PATCH", f"/v1/appStoreVersions/{surum['id']}", {"data": {
            "type": "appStoreVersions", "id": surum["id"], "attributes": yeni}})
    print(yeni or "değişiklik yok")


@adim("Mağaza metinleri (yalnızca boş olanlar)")
def surum_metinleri(surum):
    d = istek("GET", f"/v1/appStoreVersions/{surum['id']}/appStoreVersionLocalizations")["data"]
    for y in d:
        a = y["attributes"]
        hedef = {"description": ACIKLAMA, "keywords": ANAHTAR_KELIMELER,
                 "promotionalText": TANITIM, "supportUrl": DESTEK_URL}
        yeni = {k: v for k, v in hedef.items() if not a.get(k)}
        if yeni:
            istek("PATCH", f"/v1/appStoreVersionLocalizations/{y['id']}", {"data": {
                "type": "appStoreVersionLocalizations", "id": y["id"], "attributes": yeni}})
        print(a.get("locale"), "->", sorted(yeni) or "değişiklik yok")
        try:
            setler = istek("GET", f"/v1/appStoreVersionLocalizations/{y['id']}/appScreenshotSets")["data"]
            print("  ekran görüntüsü setleri:", [s["attributes"]["screenshotDisplayType"] for s in setler] or "YOK")
        except ApiHatasi as e:
            print("  ekran görüntüleri okunamadı:", e)


def main():
    app = uygulama()
    app_info = duzenlenebilir_app_info(app["id"])
    kategori(app_info)
    yas(app_info)
    icerik_haklari(app)
    app_info_metinleri(app_info)
    fiyat(app["id"])
    ulkeler(app["id"])
    surum = duzenlenebilir_surum(app["id"])
    if surum:
        surum_bilgisi(surum)
        surum_metinleri(surum)
    else:
        print("Düzenlenebilir App Store sürümü yok (Codemagic yayın adımı oluşturacak)")
    print("\nÖzet:", "hepsi tamam" if not hatalar else "başarısız adımlar: " + ", ".join(hatalar))
    # Hata olsa bile derleme sürsün: eksik bir şey varsa Codemagic'in
    # incelemeye gönderme adımı Apple'ın açık hata mesajıyla duracak.


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        # Bu adım yardımcıdır: başarısız olursa derleme durmasın, App Store'a
        # gönderim yine denensin (eksik varsa Apple'ın hatası orada görünür).
        print("!! App Store sayfası hazırlanamadı:", repr(e))
