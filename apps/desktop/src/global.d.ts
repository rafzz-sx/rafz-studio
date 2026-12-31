import type { RafzDesktopAPI } from '../electron/ipc/types';

declare global {
  interface Window {
    rafzDesktop?: RafzDesktopAPI;
  }
}

export {};
