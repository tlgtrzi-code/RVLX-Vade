@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo  RVLX Vade - Surum yukseltme
echo ============================================
echo.

set "YENI=%~1"
set "SIMDIKI="
set "ONERI="
for /f "tokens=1,2" %%a in ('node scripts\surum.mjs --mevcut 2^>nul') do (
  set "SIMDIKI=%%a"
  set "ONERI=%%b"
)
rem Surum verilmediyse tek adim yukari, tek haneli parcalarla (1.0.9 -> 1.1.0), onay sorularak.
if defined YENI goto :uygula
if not defined ONERI (
  echo HATA: Simdiki surum okunamadi.
  goto :hata
)
echo Simdiki surum: %SIMDIKI%
set "ONAY="
set /p "ONAY=Surum %SIMDIKI% -> %ONERI% olarak yukseltilsin mi? (E/H): "
if /i not "%ONAY%"=="E" goto :vazgec
set "YENI=%ONERI%"

:uygula
node scripts\surum.mjs %YENI% || goto :hata

echo.
echo Bitti. Kurulum paketi icin EXE_VE_SETUP_DERLE.bat calistirin.
echo Surum degisikligini commit etmeyi unutmayin.
if not defined RVLX_NO_PAUSE pause
exit /b 0

:vazgec
echo.
echo Surum degistirilmedi (onay verilmedi).
if not defined RVLX_NO_PAUSE pause
exit /b 0

:hata
echo.
echo ============================================
echo  SURUM DEGISMEDI - yukaridaki hatayi kontrol edin
echo ============================================
if not defined RVLX_NO_PAUSE pause
exit /b 1
