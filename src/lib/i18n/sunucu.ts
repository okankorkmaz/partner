/**
 * Sunucuda etkin dili eşzamanlı okur: Next.js'in istek deposundaki `dil` çerezi,
 * yoksa Ayarlar → Genel Ayarlar'daki sistem varsayılanı. Kök yerleşim ve instrumentation
 * tarafından yüklenir; sunucu ve istemci bileşenlerinin sunucu çiziminde aynı okuyucu kullanılır.
 */
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";
import { DIL_CEREZI, dilGecerli, type Dil } from "./index";

declare global {
  var __sistemDili: Dil | undefined;
}

export function sistemDiliniAyarla(d: unknown) {
  globalThis.__sistemDili = dilGecerli(d) ? d : "tr";
}

globalThis.__arayuzDili = () => {
  try {
    const depo = workUnitAsyncStorage.getStore() as { cookies?: { get(ad: string): { value: string } | undefined } } | undefined;
    const secilen = depo?.cookies?.get?.(DIL_CEREZI)?.value;
    if (dilGecerli(secilen)) return secilen;
  } catch {
    // İstek dışında (derleme, zamanlanmış iş) varsayılan kullanılır.
  }
  return globalThis.__sistemDili ?? "tr";
};
