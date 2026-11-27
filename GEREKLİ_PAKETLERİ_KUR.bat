@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo  RVLX Vade - Bagimlilik Kurulumu
echo ============================================
echo  Temiz bir klasorde de calisir: node_modules ve Rust
echo  paketleri bastan kurulur.
echo.

echo [1/4] Gerekli araclar kontrol ediliyor...
set "EKSIK="
where node  >nul 2>&1 || set "EKSIK=%EKSIK% Node.js"
where pnpm  >nul 2>&1 || set "EKSIK=%EKSIK% pnpm"
where cargo >nul 2>&1 || set "EKSIK=%EKSIK% Rust(rustup)"
if defined EKSIK (
  echo.
  echo HATA: Su araclar bulunamadi:%EKSIK%
  echo Node.js 22+, pnpm 11 ve rustup gerekir ^(RVLX_Vade\README.md, Gelistirme^).
  goto :hata
)
rem rustup kurulu ama varsayilan arac zinciri secilmemisse cargo calismaz.
cargo --version >nul 2>&1
if errorlevel 1 (
  echo   Rust arac zinciri secili degil; "rustup default stable" calistiriliyor...
  rustup default stable || goto :hata
)
for /f "delims=" %%v in ('node -v') do echo   Node.js  %%v
for /f "delims=" %%v in ('pnpm -v') do echo   pnpm     %%v
for /f "delims=" %%v in ('cargo --version') do echo   %%v

set "VSOK="
set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
if not exist "%VSWHERE%" goto :vs_bitti
for /f "delims=" %%v in ('"%VSWHERE%" -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath') do set "VSOK=1"
:vs_bitti
if not defined VSOK echo   UYARI: Visual Studio C++ Build Tools bulunamadi. Uygulamayi derlemek icin gerekir.
echo.

echo [2/4] Node paketleri kuruluyor (pnpm)...
if exist "pnpm-lock.yaml" (
  call pnpm install --frozen-lockfile || goto :hata
) else (
  call pnpm install || goto :hata
)
echo.

echo [3/4] Rust bagimliliklari indiriliyor (cargo fetch)...
cargo fetch --manifest-path src-tauri\Cargo.toml || goto :hata
echo.

echo [4/4] Surum numaralari kontrol ediliyor...
node scripts\surum.mjs --kontrol || goto :hata
echo.

echo ============================================
echo  KURULUM TAMAMLANDI
echo  Gelistirme icin: DİREK_BAŞLAT.bat
echo  Kurulum paketi:  EXE_VE_SETUP_DERLE.bat
echo ============================================
if not defined RVLX_NO_PAUSE pause
exit /b 0

:hata
echo.
echo ============================================
echo  KURULUM BASARISIZ - yukaridaki hatayi kontrol edin
echo ============================================
if not defined RVLX_NO_PAUSE pause
exit /b 1
