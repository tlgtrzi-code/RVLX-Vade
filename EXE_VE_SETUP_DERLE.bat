@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo  RVLX Vade - Kurulum Paketi (setup.exe)
echo ============================================
echo.

if not exist "node_modules" (
  echo HATA: node_modules yok. Once GEREKLİ_PAKETLERİ_KUR.bat calistirin.
  goto :hata
)

echo [1/3] Surum numaralari ve testler kontrol ediliyor...
node scripts\surum.mjs --kontrol >nul || goto :hata
for /f "delims=" %%v in ('node scripts\surum.mjs --kontrol') do set "SURUM=%%v"
echo   Derlenecek surum: %SURUM%
call pnpm test || goto :hata
echo.

echo [2/3] Arayuz (tsc + vite) ve setup.exe derleniyor (Rust: ilk seferde uzun surer)...
call pnpm tauri build || goto :hata
echo.

echo [3/3] Yayin klasoru hazirlaniyor...
call node scripts\paketle.mjs || goto :hata
echo.

echo ============================================
echo  BUILD TAMAMLANDI - RVLX Vade %SURUM%
echo  Yayin klasoru: release\
echo    RVLX-Vade-Setup-%SURUM%.exe
echo    SHA256SUMS.txt   (GitHub yayinina ikisi birlikte konur)
echo ============================================
if exist "release" start "" "release"
if not defined RVLX_NO_PAUSE pause
exit /b 0

:hata
echo.
echo ============================================
echo  BUILD BASARISIZ - yukaridaki hatayi kontrol edin
echo ============================================
if not defined RVLX_NO_PAUSE pause
exit /b 1
