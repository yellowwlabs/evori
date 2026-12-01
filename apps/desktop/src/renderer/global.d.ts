import type { SurfApi } from '../preload/chromePreload';

declare global {
  interface Window {
    surf: SurfApi;
  }
}

export {};
