// What the build takes in as text (tools/page/build.mjs).
declare module '*.sid' { const bytes: Uint8Array; export default bytes; }
declare module '*.png' { const src: string; export default src; }
