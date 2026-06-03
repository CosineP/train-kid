/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEV_GEO: { lat: number; lon: number } | null;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
