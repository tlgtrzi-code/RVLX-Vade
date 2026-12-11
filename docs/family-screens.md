# RVLX Vade — ARVELX family screens

Standard: `../../docs/ui-standard.md`.

Sign-in, forced update and the account card are centred cards over the dimmed, `inert` app (`src/arayuz/AileKarti.tsx`, own `--a-*` tokens and IBM Plex from `src/stil/fonts/` in `uygulama.css`). The top-bar avatar (`Avatar.tsx`, `avatarBilgisi.ts`) opens `pencereler/HesapKarti.tsx`; the LM `avatar` (1–20, answer or token claim) is stored in `hesap.bin`, pictures in `public/avatarlar/`, none → initials. Product icons: `public/urunler/` (96 px copies of `../../rvlx_logo/`). Tray: `src-tauri/icons/tepsi.png` (Vade icon + ARVELX mark, tray only) and menu header / aç / Hesap / Güncellemeleri denetle / Tamamen kapat (`vade://tepsi` event to the page).
