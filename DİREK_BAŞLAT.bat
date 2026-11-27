@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo  RVLX Vade - Gelistirme modunda baslat
echo ============================================
echo.
echo Build almadan calisir; koddaki degisiklikler pencereye aninda yansir.
echo Kapatmak icin bu pencerede Ctrl+C'ye basin veya pencereyi kapatin.
echo Veriler: %APPDATA%\com.rvlx.vade (kurulu surumle ayni klasor).
echo.

if not exist "node_modules" (
  echo HATA: node_modules yok. Once GEREKLİ_PAKETLERİ_KUR.bat calistirin.
  goto :hata
)
where cargo >nul 2>&1
if errorlevel 1 (
  echo HATA: Rust ^(rustup^) kurulu degil. https://rustup.rs adresinden kurun, sonra tekrar deneyin.
  goto :hata
)
rem rustup kurulu ama arac zinciri secilmemisse bir kez indirilir (yaklasik 250-300 MB).
cargo --version >nul 2>&1
if errorlevel 1 (
  echo Rust derleyicisi hazir degil; "rustup default stable" calistiriliyor...
  echo Ilk seferde birkac yuz MB indirilir, bir kez yapilir.
  echo.
  rustup default stable || goto :hata
  echo.
)

echo Baslatiliyor... (ilk acilista Rust derlemesi birkac dakika surebilir)
echo.
call pnpm tauri dev
if errorlevel 1 goto :hata

echo.
echo ============================================
echo  RVLX Vade kapatildi.
echo ============================================
if not defined RVLX_NO_PAUSE pause
exit /b 0

:hata
echo.
echo ============================================
echo  BASLATMA BASARISIZ - yukaridaki hatayi kontrol edin
echo ============================================
if not defined RVLX_NO_PAUSE pause
exit /b 1
