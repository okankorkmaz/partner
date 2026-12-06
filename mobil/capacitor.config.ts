import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Fynda CRM mobil uygulaması (Android ve iOS).
 * Uygulama canlı CRM'i (www.fyndahealthclinic.com) açar; web'deki her güncelleme
 * mağaza güncellemesi gerektirmeden uygulamaya da yansır.
 * İnternet yoksa www/cevrimdisi.html gösterilir.
 */
const config: CapacitorConfig = {
  appId: "com.fyndahealthclinic.crm",
  appName: "Fynda CRM",
  webDir: "www",
  backgroundColor: "#0F1E3D",
  // Sunucu, isteğin uygulamadan geldiğini bu ekten anlar.
  appendUserAgent: "FyndaCRM-Uygulama",
  server: {
    url: "https://www.fyndahealthclinic.com",
    errorPath: "cevrimdisi.html",
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#0F1E3D",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0F1E3D",
    },
    LocalNotifications: {
      smallIcon: "ic_stat_bildirim",
      iconColor: "#C9A86A",
    },
  },
};

export default config;
