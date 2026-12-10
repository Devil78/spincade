/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TARGET?: 'desktop' | 'android' | 'pi5';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
