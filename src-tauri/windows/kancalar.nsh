; RVLX Vade - NSIS installer hooks (bundle.windows.nsis.installerHooks).
; The app writes one value under HKCU\...\Run when the user turns on
; "Windows acilinca odemeleri kontrol et"; removing the app removes it too.
!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "RVLX Vade"
!macroend
