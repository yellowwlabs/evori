import type { EvoriApi } from '../preload/chromePreload';

declare global {
  interface Window {
    evori: EvoriApi;
  }
}

export {};
