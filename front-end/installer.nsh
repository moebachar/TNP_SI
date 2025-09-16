; TNP SI Desktop App - Windows Installer Script
!define APPNAME "TNP Information Systems"
!define COMPANYNAME "TNP Systems"
!define DESCRIPTION "Desktop application for System Information architecture design and analysis"

; Include backend files and setup
Section "Backend Setup" SEC01
    ; Create backend directory
    CreateDirectory "$INSTDIR\backend"

    ; Copy Python files
    SetOutPath "$INSTDIR\backend"
    File /r "${BUILD_RESOURCES_DIR}\backend\*"

    ; Create startup script
    FileOpen $4 "$INSTDIR\start_backend.bat" w
    FileWrite $4 "@echo off$\r$\n"
    FileWrite $4 "cd /d $\"$INSTDIR\backend$\"$\r$\n"
    FileWrite $4 "C:\Users\hp\anaconda3\envs\tnpc\python.exe server.py$\r$\n"
    FileClose $4
SectionEnd

; Post-install actions
Section -Post
    ; Write registry keys
    WriteRegStr HKLM "Software\${COMPANYNAME}\${APPNAME}" "" "$INSTDIR"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "DisplayName" "${APPNAME}"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "UninstallString" "$INSTDIR\uninstall.exe"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "Publisher" "${COMPANYNAME}"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "DisplayVersion" "${VERSION}"

    ; Create uninstaller
    WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd