// global.d.ts
export {};

declare global {
  interface Window {
    electronAPI: {
      sendToMain: (data: any) => void;
      onMainResponse?: (callback: (event: any, message: any) => void) => void;
    };
  }
}
