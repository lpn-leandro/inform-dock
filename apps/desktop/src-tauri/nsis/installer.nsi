Target x86-unicode
Unicode true
ManifestDPIAware true
ManifestDPIAwareness PerMonitorV2

!if "{{compression}}" == "none"
  SetCompress off
!else
  SetCompressor /SOLID "{{compression}}"
!endif

{{#if signed_plugins_path}}
!addplugindir "{{signed_plugins_path}}"
{{else}}
{{#each additional_plugins_paths}}
!addplugindir "{{this}}"
{{/each}}
{{/if}}

!include MUI2.nsh
!include nsDialogs.nsh
!include FileFunc.nsh
!include x64.nsh
!include WordFunc.nsh
!include "FileAssociation.nsh"
!include "Win\COM.nsh"
!include "Win\Propkey.nsh"
!include "Win\RestartManager.nsh"
!include "StrFunc.nsh"
${StrCase}
${StrLoc}

!define TAURIDIR "{{tauri_dir}}"

{{#if installer_hooks}}
!include "{{installer_hooks}}"
{{/if}}

!define MANUFACTURER "{{manufacturer}}"
!define PRODUCTNAME "{{product_name}}"
!define VERSION "{{version}}"
!define VERSIONWITHBUILD "{{version_with_build}}"
!define HOMEPAGE "{{homepage}}"
!define INSTALLMODE "{{install_mode}}"
!define LICENSE "{{license}}"
!define INSTALLERICON "{{installer_icon}}"
!define SIDEBARIMAGE "{{sidebar_image}}"
!define HEADERIMAGE "{{header_image}}"
!define UNINSTALLERICON "{{uninstaller_icon}}"
!define UNINSTALLERHEADERIMAGE "{{uninstaller_header_image}}"
!define MAINBINARYNAME "{{main_binary_name}}"
!define MAINBINARYSRCPATH "{{main_binary_path}}"
!define BUNDLEID "{{bundle_id}}"
!define COPYRIGHT "{{copyright}}"
!define OUTFILE "{{out_file}}"
!define ARCH "{{arch}}"
!define ALLOWDOWNGRADES "{{allow_downgrades}}"
!define DISPLAYLANGUAGESELECTOR "{{display_language_selector}}"
!define INSTALLWEBVIEW2MODE "{{install_webview2_mode}}"
!define WEBVIEW2INSTALLERARGS "{{webview2_installer_args}}"
!define WEBVIEW2BOOTSTRAPPERPATH "{{webview2_bootstrapper_path}}"
!define WEBVIEW2INSTALLERPATH "{{webview2_installer_path}}"
!define MINIMUMWEBVIEW2VERSION "{{minimum_webview2_version}}"
!define WINDOWSUNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall"
!define UNINSTKEY "${WINDOWSUNINSTKEY}\${PRODUCTNAME}"
!define MANUKEY "Software\${MANUFACTURER}"
!define MANUPRODUCTKEY "${MANUKEY}\${PRODUCTNAME}"
!define UNINSTALLERSIGNCOMMAND "{{uninstaller_sign_cmd}}"
!define ESTIMATEDSIZE "{{estimated_size}}"
!define STARTMENUFOLDER "{{start_menu_folder}}"

!addplugindir "${ADDITIONALPLUGINSPATH}"

; Win32 constants for frameless dark UI
!ifndef WS_CAPTION
  !define WS_CAPTION 0x00C00000
!endif
!ifndef WS_THICKFRAME
  !define WS_THICKFRAME 0x00040000
!endif
!ifndef WS_CLIPSIBLINGS
  !define WS_CLIPSIBLINGS 0x04000000
!endif
!ifndef SS_NOTIFY
  !define SS_NOTIFY 0x00000100
!endif
!ifndef SS_BITMAP
  !define SS_BITMAP 0x0000000E
!endif
!ifndef STM_SETIMAGE
  !define STM_SETIMAGE 0x0172
!endif
!ifndef IMAGE_BITMAP
  !define IMAGE_BITMAP 0
!endif
!ifndef LR_LOADFROMFILE
  !define LR_LOADFROMFILE 0x0010
!endif
!ifndef PBM_SETBARCOLOR
  !define PBM_SETBARCOLOR 0x0409
!endif
!ifndef PBM_SETBKCOLOR
  !define PBM_SETBKCOLOR 0x2001
!endif
!ifndef SWP_NOZORDER
  !define SWP_NOZORDER 0x0004
!endif
!ifndef SWP_FRAMECHANGED
  !define SWP_FRAMECHANGED 0x0020
!endif
!ifndef DWMWA_WINDOW_CORNER_PREFERENCE
  !define DWMWA_WINDOW_CORNER_PREFERENCE 33
!endif
!ifndef DWMWCP_ROUND
  !define DWMWCP_ROUND 2
!endif

; Command line flags
Var PassiveMode    ; /P
Var UpdateMode     ; /UPDATE
Var NoShortcutMode ; /NS

Var AppStartMenuFolder
Var WixUninstallKey
Var PreviousInstallDir
Var OldMainBinaryName
Var CmdLineInstallDir
Var ExistingVersion
Var VersionCompareResult

; Custom UI handles & DPI metrics
Var BgImageHandle
Var DialogDpi
Var WinWidth
Var WinHeight
Var TitleFont
Var StepFont
Var StatusFont
Var BtnFont
Var StepLabel
Var StatusLabel
Var ProgressHwnd
Var LaunchOnFinish

!include "console.nsh"
!include "context.nsh"
!include "dpi.nsh"
!include "process.nsh"
!include "shell.nsh"
!include "shortcuts.nsh"

Name "${PRODUCTNAME}"
BrandingText " "
OutFile "${OUTFILE}"

!define PLACEHOLDER_INSTALL_DIR "placeholder\${PRODUCTNAME}"
InstallDir "${PLACEHOLDER_INSTALL_DIR}"

VIProductVersion "${VERSIONWITHBUILD}"
VIAddVersionKey "ProductName" "${PRODUCTNAME}"
VIAddVersionKey "FileDescription" "${PRODUCTNAME}"
VIAddVersionKey "LegalCopyright" "${COPYRIGHT}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"

!if "${UNINSTALLERSIGNCOMMAND}" != ""
  !uninstfinalize '${UNINSTALLERSIGNCOMMAND}'
!endif

!if "${INSTALLMODE}" == "perMachine"
  RequestExecutionLevel admin
!endif

!if "${INSTALLMODE}" == "currentUser"
  RequestExecutionLevel user
!endif

!if "${INSTALLMODE}" == "both"
  !define MULTIUSER_MUI
  !define MULTIUSER_INSTALLMODE_INSTDIR "${PRODUCTNAME}"
  !define MULTIUSER_INSTALLMODE_COMMANDLINE
  !if "${ARCH}" == "x64"
    !define MULTIUSER_USE_PROGRAMFILES64
  !else if "${ARCH}" == "arm64"
    !define MULTIUSER_USE_PROGRAMFILES64
  !endif
  !define MULTIUSER_INSTALLMODE_DEFAULT_REGISTRY_KEY "${UNINSTKEY}"
  !define MULTIUSER_INSTALLMODE_DEFAULT_REGISTRY_VALUENAME "CurrentUser"
  !define MULTIUSER_INSTALLMODEPAGE_SHOWUSERNAME
  !define MULTIUSER_INSTALLMODE_FUNCTION SetMultiUserInstallLocation
  !define MULTIUSER_EXECUTIONLEVEL Highest
  !include MultiUser.nsh
!endif

!if "${INSTALLERICON}" != ""
  !ifndef MUI_ICON
    !define MUI_ICON "${INSTALLERICON}"
  !endif
!endif

!if "${UNINSTALLERICON}" != ""
  !ifndef MUI_UNICON
    !define MUI_UNICON "${UNINSTALLERICON}"
  !endif
!endif

!define MUI_LANGDLL_REGISTRY_ROOT "HKCU"
!define MUI_LANGDLL_REGISTRY_KEY "${MANUPRODUCTKEY}"
!define MUI_LANGDLL_REGISTRY_VALUENAME "Installer Language"

; ---------------------------------------------------------------------------
; Custom UI Helpers (Epic-style dark frameless layout)
; ---------------------------------------------------------------------------

!macro ScalePx OUT VAR_PX
  IntOp ${OUT} ${VAR_PX} * $DialogDpi
  IntOp ${OUT} ${OUT} / 96
!macroend

!macro SetInstallStep STEP_TEXT STATUS_TEXT
  ${If} $StepLabel != 0
    ShowWindow $StepLabel ${SW_HIDE}
    SendMessage $StepLabel ${WM_SETTEXT} 0 "STR:${STEP_TEXT}"
    ShowWindow $StepLabel ${SW_SHOW}
  ${EndIf}
  ${If} $StatusLabel != 0
    ShowWindow $StatusLabel ${SW_HIDE}
    SendMessage $StatusLabel ${WM_SETTEXT} 0 "STR:${STATUS_TEXT}"
    ShowWindow $StatusLabel ${SW_SHOW}
  ${EndIf}
!macroend

Function EpicInitWindow
  ${If} $WinWidth <> 0
    Return
  ${EndIf}

  ; Detect DPI for current window (Windows 10 1607+), fallback to 96
  System::Call 'user32::GetDpiForWindow(p $HWNDPARENT) i.r0'
  ${If} $0 <= 0
    StrCpy $DialogDpi 96
  ${Else}
    StrCpy $DialogDpi $0
  ${EndIf}

  !insertmacro ScalePx $WinWidth 580
  !insertmacro ScalePx $WinHeight 326

  ; Remove standard titlebar & sizing border
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -16) i.r0'
  IntOp $0 $0 & 0xFF3BFFFF
  System::Call 'user32::SetWindowLong(p $HWNDPARENT, i -16, i $0)'

  ; Center on primary screen
  System::Call 'user32::GetSystemMetrics(i 0) i.r1'
  System::Call 'user32::GetSystemMetrics(i 1) i.r2'
  IntOp $1 $1 - $WinWidth
  IntOp $1 $1 / 2
  IntOp $2 $2 - $WinHeight
  IntOp $2 $2 / 2
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i $1, i $2, i $WinWidth, i $WinHeight, i ${SWP_NOZORDER}|${SWP_FRAMECHANGED})'

  ; Windows 11 rounded corners (ignored safely on Windows 10)
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i ${DWMWA_WINDOW_CORNER_PREFERENCE}, *i ${DWMWCP_ROUND}, i 4)'

  ; Hide standard NSIS outer buttons and footer chrome
  GetDlgItem $0 $HWNDPARENT 1
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 2
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 1028
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 1035
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 1256
  ShowWindow $0 ${SW_HIDE}

  ; Dark background color on parent window (#0A0A14 -> 0x140A0A)
  SetCtlColors $HWNDPARENT 0xFFFFFF 0x140A0A

  ; Extract background bitmap to $PLUGINSDIR
  InitPluginsDir
  File "/oname=$PLUGINSDIR\installer-bg.bmp" "${TAURIDIR}\nsis\installer-bg.bmp"
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\installer-bg.bmp", i ${IMAGE_BITMAP}, i $WinWidth, i $WinHeight, i ${LR_LOADFROMFILE}) p.s'
  Pop $BgImageHandle

  ; Create crisp Segoe UI fonts scaled to DPI
  !insertmacro ScalePx $0 17
  CreateFont $TitleFont "Segoe UI" $0 600
  !insertmacro ScalePx $0 13
  CreateFont $StepFont "Segoe UI" $0 400
  !insertmacro ScalePx $0 21
  CreateFont $StatusFont "Segoe UI" $0 700
  !insertmacro ScalePx $0 14
  CreateFont $BtnFont "Segoe UI" $0 600
FunctionEnd

Function EpicDragWindow
  ; Allow dragging frameless window when clicking background
  System::Call 'user32::ReleaseCapture()'
  SendMessage $HWNDPARENT 0x00A1 2 0
FunctionEnd

Function EpicCancelClick
  SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
FunctionEnd

Function EpicNextClick
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $HWNDPARENT 0x0111 1 $0
FunctionEnd

Function EpicCreateChrome
  ; $0 = inner dialog hwnd
  Pop $0
  System::Call 'user32::SetWindowPos(p $0, p 0, i 0, i 0, i $WinWidth, i $WinHeight, i ${SWP_NOZORDER})'
  SetCtlColors $0 0xFFFFFF 0x140A0A

  ; Top-left title next to InformDock icon (icon is baked at 36,30 in 960x540 -> ~22,18 at 580x326)
  !insertmacro ScalePx $1 56
  !insertmacro ScalePx $2 21
  !insertmacro ScalePx $3 420
  !insertmacro ScalePx $4 26
  ${NSD_CreateLabel} $1 $2 $3 $4 "Instalar o ${PRODUCTNAME}"
  Pop $R1
  SendMessage $R1 ${WM_SETFONT} $TitleFont 1
  SetCtlColors $R1 0xF4F4F8 transparent
  ${If} $UpdateMode = 1
    SendMessage $R1 ${WM_SETTEXT} 0 "STR:Atualizar o ${PRODUCTNAME}"
  ${EndIf}

  ; Top-right close button
  !insertmacro ScalePx $2 42
  IntOp $1 $WinWidth - $2
  !insertmacro ScalePx $2 14
  !insertmacro ScalePx $3 28
  !insertmacro ScalePx $4 28
  ${NSD_CreateButton} $1 $2 $3 $4 "×"
  Pop $R2
  SendMessage $R2 ${WM_SETFONT} $TitleFont 1
  ${NSD_OnClick} $R2 EpicCancelClick
FunctionEnd

Function EpicCreateBackground
  ; $0 = inner dialog hwnd (creates full-bleed bitmap behind controls on native #32770 page)
  Pop $0
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "", i ${WS_CHILD}|${WS_VISIBLE}|${SS_BITMAP}, i 0, i 0, i $WinWidth, i $WinHeight, p $0, p 0, p 0, p 0) p.r1'
  SendMessage $1 ${STM_SETIMAGE} ${IMAGE_BITMAP} $BgImageHandle
  ; Push bitmap to bottom of Z-order so labels sit cleanly on top
  System::Call 'user32::SetWindowPos(p $1, p 1, i 0, i 0, i $WinWidth, i $WinHeight, i 0)'
FunctionEnd

Function EpicCreateNsdBackground
  ; Creates an nsDialogs-managed full-bleed bitmap so drag click works safely
  ${NSD_CreateBitmap} 0 0 100% 100% ""
  Pop $1
  System::Call 'user32::SetWindowPos(p $1, p 1, i 0, i 0, i $WinWidth, i $WinHeight, i 0)'
  SendMessage $1 ${STM_SETIMAGE} ${IMAGE_BITMAP} $BgImageHandle
  ${NSD_OnClick} $1 EpicDragWindow
FunctionEnd

; ---------------------------------------------------------------------------
; Page 1: Welcome (skipped in /P or /UPDATE mode)
; ---------------------------------------------------------------------------
Var WelcomeDialog

Function PageEpicWelcome
  ${If} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    Abort
  ${EndIf}

  Call EpicInitWindow

  nsDialogs::Create /NOUNLOAD 1018
  Pop $WelcomeDialog
  ${If} $WelcomeDialog == error
    Abort
  ${EndIf}

  Push $WelcomeDialog
  Call EpicCreateChrome

  ; Step / Subtitle
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 224
  !insertmacro ScalePx $3 360
  !insertmacro ScalePx $4 20
  ${NSD_CreateLabel} $1 $2 $3 $4 "Versão ${VERSION}  •  Windows"
  Pop $R3
  SendMessage $R3 ${WM_SETFONT} $StepFont 1
  SetCtlColors $R3 0xA89A9A transparent

  ; Main bold headline
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 248
  !insertmacro ScalePx $3 420
  !insertmacro ScalePx $4 32
  ${NSD_CreateLabel} $1 $2 $3 $4 "Pronto para instalar o ${PRODUCTNAME}"
  Pop $R4
  SendMessage $R4 ${WM_SETFONT} $StatusFont 1
  SetCtlColors $R4 0xFFFFFF transparent

  ; Install button (bottom-right)
  !insertmacro ScalePx $2 152
  IntOp $1 $WinWidth - $2
  !insertmacro ScalePx $2 272
  !insertmacro ScalePx $3 124
  !insertmacro ScalePx $4 34
  ${NSD_CreateButton} $1 $2 $3 $4 "Instalar"
  Pop $R5
  SendMessage $R5 ${WM_SETFONT} $BtnFont 1
  ${NSD_OnClick} $R5 EpicNextClick

  Call EpicCreateNsdBackground

  nsDialogs::Show
FunctionEnd

; ---------------------------------------------------------------------------
; Page 2: Install Progress (Epic Games layout)
; ---------------------------------------------------------------------------
Function EpicInstFilesShow
  Call EpicInitWindow

  FindWindow $0 "#32770" "" $HWNDPARENT
  ${If} $0 = 0
    Return
  ${EndIf}

  System::Call 'user32::SetWindowPos(p $0, p 0, i 0, i 0, i $WinWidth, i $WinHeight, i ${SWP_NOZORDER})'
  SetCtlColors $0 0xFFFFFF 0x140A0A

  ; Hide default NSIS details list, button, and status label
  GetDlgItem $1 $0 1016
  ShowWindow $1 ${SW_HIDE}
  GetDlgItem $1 $0 1027
  ShowWindow $1 ${SW_HIDE}
  GetDlgItem $1 $0 1006
  ShowWindow $1 ${SW_HIDE}

  ; Title label (top-left)
  !insertmacro ScalePx $1 56
  !insertmacro ScalePx $2 21
  !insertmacro ScalePx $3 440
  !insertmacro ScalePx $4 26
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "Instalar o ${PRODUCTNAME}", i ${WS_CHILD}|${WS_VISIBLE}|${WS_CLIPSIBLINGS}, i $1, i $2, i $3, i $4, p $0, p 0, p 0, p 0) p.r5'
  SendMessage $5 ${WM_SETFONT} $TitleFont 1
  SetCtlColors $5 0xF4F4F8 transparent
  ${If} $UpdateMode = 1
    SendMessage $5 ${WM_SETTEXT} 0 "STR:Atualizar o ${PRODUCTNAME}"
  ${EndIf}

  ; Step label ("Etapa 1 de 4")
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 224
  !insertmacro ScalePx $3 360
  !insertmacro ScalePx $4 20
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "Etapa 1 de 4", i ${WS_CHILD}|${WS_VISIBLE}|${WS_CLIPSIBLINGS}, i $1, i $2, i $3, i $4, p $0, p 0, p 0, p 0) p.r5'
  StrCpy $StepLabel $5
  SendMessage $StepLabel ${WM_SETFONT} $StepFont 1
  SetCtlColors $StepLabel 0xA89A9A transparent

  ; Main bold status label
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 248
  !insertmacro ScalePx $3 500
  !insertmacro ScalePx $4 32
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "Preparando instalação...", i ${WS_CHILD}|${WS_VISIBLE}|${WS_CLIPSIBLINGS}, i $1, i $2, i $3, i $4, p $0, p 0, p 0, p 0) p.r5'
  StrCpy $StatusLabel $5
  SendMessage $StatusLabel ${WM_SETFONT} $StatusFont 1
  SetCtlColors $StatusLabel 0xFFFFFF transparent

  ; Style & reposition progress bar (1004) as sleek bottom cyan bar
  GetDlgItem $ProgressHwnd $0 1004
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 292
  !insertmacro ScalePx $4 56
  IntOp $3 $WinWidth - $4
  !insertmacro ScalePx $4 5
  System::Call 'user32::SetWindowPos(p $ProgressHwnd, p 0, i $1, i $2, i $3, i $4, i ${SWP_NOZORDER})'
  System::Call 'uxtheme::SetWindowTheme(p $ProgressHwnd, w "", w "")'
  SendMessage $ProgressHwnd ${PBM_SETBKCOLOR} 0 0x382A2A
  SendMessage $ProgressHwnd ${PBM_SETBARCOLOR} 0 0xDCC828

  ; Background bitmap behind all controls
  Push $0
  Call EpicCreateBackground
FunctionEnd

; ---------------------------------------------------------------------------
; Page 3: Finish (same dark frameless theme)
; ---------------------------------------------------------------------------
Var FinishDialog

Function PageEpicFinish
  ${If} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    Abort
  ${EndIf}

  Call EpicInitWindow

  nsDialogs::Create /NOUNLOAD 1018
  Pop $FinishDialog
  ${If} $FinishDialog == error
    Abort
  ${EndIf}

  Push $FinishDialog
  Call EpicCreateChrome

  ; Step label ("Etapa 4 de 4")
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 224
  !insertmacro ScalePx $3 360
  !insertmacro ScalePx $4 20
  ${NSD_CreateLabel} $1 $2 $3 $4 "Etapa 4 de 4"
  Pop $R3
  SendMessage $R3 ${WM_SETFONT} $StepFont 1
  SetCtlColors $R3 0xA89A9A transparent

  ; Main bold headline
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 248
  !insertmacro ScalePx $3 420
  !insertmacro ScalePx $4 32
  ${NSD_CreateLabel} $1 $2 $3 $4 "Instalação concluída!"
  Pop $R4
  SendMessage $R4 ${WM_SETFONT} $StatusFont 1
  SetCtlColors $R4 0xFFFFFF transparent

  ; Launch checkbox (subtle)
  StrCpy $LaunchOnFinish 1
  !insertmacro ScalePx $1 28
  !insertmacro ScalePx $2 284
  !insertmacro ScalePx $3 220
  !insertmacro ScalePx $4 22
  ${NSD_CreateCheckbox} $1 $2 $3 $4 "Abrir o ${PRODUCTNAME}"
  Pop $R6
  SendMessage $R6 ${WM_SETFONT} $StepFont 1
  SetCtlColors $R6 0xE0E0EA 0x140A0A
  ${NSD_Check} $R6
  ${NSD_OnClick} $R6 OnFinishCheckboxClick

  ; Finish button (bottom-right)
  !insertmacro ScalePx $2 152
  IntOp $1 $WinWidth - $2
  !insertmacro ScalePx $2 272
  !insertmacro ScalePx $3 124
  !insertmacro ScalePx $4 34
  ${NSD_CreateButton} $1 $2 $3 $4 "Concluir"
  Pop $R5
  SendMessage $R5 ${WM_SETFONT} $BtnFont 1
  ${NSD_OnClick} $R5 EpicFinishClick

  Call EpicCreateNsdBackground

  nsDialogs::Show
FunctionEnd

Function OnFinishCheckboxClick
  Pop $0
  ${NSD_GetState} $0 $LaunchOnFinish
FunctionEnd

Function EpicFinishClick
  ${If} $LaunchOnFinish = 1
    Call RunMainBinary
  ${EndIf}
  Call EpicNextClick
FunctionEnd

; ---------------------------------------------------------------------------
; Installer Pages Order
; ---------------------------------------------------------------------------
Page custom PageEpicWelcome

!if "${INSTALLMODE}" == "both"
  !define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfPassive
  !insertmacro MULTIUSER_PAGE_INSTALLMODE
!endif

!define MUI_PAGE_CUSTOMFUNCTION_PRE Skip
!insertmacro MUI_PAGE_STARTMENU Application $AppStartMenuFolder

!define MUI_PAGE_CUSTOMFUNCTION_SHOW EpicInstFilesShow
!insertmacro MUI_PAGE_INSTFILES

Page custom PageEpicFinish

Function RunMainBinary
  nsis_tauri_utils::RunAsUser "$INSTDIR\${MAINBINARYNAME}.exe" ""
FunctionEnd

; ---------------------------------------------------------------------------
; Uninstaller Pages
; ---------------------------------------------------------------------------
!include "pages\uninstall-confirm.nsh"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.ConfirmShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.ConfirmLeave
!define MUI_PAGE_CUSTOMFUNCTION_PRE un.SkipIfPassive
!insertmacro MUI_UNPAGE_CONFIRM

!insertmacro MUI_UNPAGE_INSTFILES

; Languages
{{#each languages}}
  !insertmacro MUI_LANGUAGE "{{this}}"
  LangString choowHowToInstall 0 ""
{{/each}}
!insertmacro MUI_RESERVEFILE_LANGDLL
{{#each language_files}}
  !include "{{this}}"
{{/each}}

Function .onInit
  StrCpy $WinWidth 0
  StrCpy $StepLabel 0
  StrCpy $StatusLabel 0
  StrCpy $WixUninstallKey ""

  ${GetOptions} $CMDLINE "/P" $PassiveMode
  ${IfNot} ${Errors}
    StrCpy $PassiveMode 1
  ${EndIf}

  ${GetOptions} $CMDLINE "/NS" $NoShortcutMode
  ${IfNot} ${Errors}
    StrCpy $NoShortcutMode 1
  ${EndIf}

  ${GetOptions} $CMDLINE "/UPDATE" $UpdateMode
  ${IfNot} ${Errors}
    StrCpy $UpdateMode 1
  ${EndIf}

  !if "${DISPLAYLANGUAGESELECTOR}" == "true"
    !insertmacro MUI_LANGDLL_DISPLAY
  !endif

  !insertmacro SetContext

  ${If} $INSTDIR != "${PLACEHOLDER_INSTALL_DIR}"
    StrCpy $CmdLineInstallDir $INSTDIR
  ${Else}
    !if "${INSTALLMODE}" == "perMachine"
      ${If} ${RunningX64}
        !if "${ARCH}" == "x64"
          StrCpy $INSTDIR "$PROGRAMFILES64\${PRODUCTNAME}"
        !else if "${ARCH}" == "arm64"
          StrCpy $INSTDIR "$PROGRAMFILES64\${PRODUCTNAME}"
        !else
          StrCpy $INSTDIR "$PROGRAMFILES32\${PRODUCTNAME}"
        !endif
      ${Else}
        StrCpy $INSTDIR "$PROGRAMFILES\${PRODUCTNAME}"
      ${EndIf}
    !else if "${INSTALLMODE}" == "currentUser"
      StrCpy $INSTDIR "$LOCALAPPDATA\${PRODUCTNAME}"
    !endif

    Call RestorePreviousInstallLocation
  ${EndIf}

  !if "${INSTALLMODE}" == "both"
    !insertmacro MULTIUSER_INIT
  !endif

  !if "${ALLOWDOWNGRADES}" == "false"
  ${If} ${Silent}
  ${OrIf} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    ReadRegStr $ExistingVersion SHCTX "${UNINSTKEY}" "DisplayVersion"
    nsis_tauri_utils::SemverCompare "${VERSION}" $ExistingVersion
    Pop $VersionCompareResult
    ${If} $VersionCompareResult = -1
      ${If} ${Silent}
        !insertmacro WriteErrorToConsole "$(silentDowngrades)"
      ${Else}
        MessageBox MB_ICONSTOP "$(silentDowngrades)"
      ${EndIf}
      Abort
    ${EndIf}
  ${EndIf}
  !endif
FunctionEnd

!include "webview2.nsh"

Var InstalledSize
Var InstalledFileCount
Var InstalledDirCount

Section Install
  SetOutPath $INSTDIR

  !insertmacro SetInstallStep "Etapa 1 de 4" "Preparando instalação..."

  !ifmacrodef NSIS_HOOK_PREINSTALL
    !insertmacro NSIS_HOOK_PREINSTALL
  !endif

  !insertmacro CheckIfAppIsRunning "$INSTDIR\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"

  !insertmacro SetInstallStep "Etapa 2 de 4" "Copiando arquivos do ${PRODUCTNAME}..."

  File "${MAINBINARYSRCPATH}"

  ; Copy resources
  {{#each resources_dirs}}
    CreateDirectory "$INSTDIR\{{this}}"
  {{/each}}
  {{#each resources}}
    File /a "/oname={{this.[1]}}" "{{no-escape @key}}"
  {{/each}}

  {{#each binaries}}
    File /a "/oname={{this}}" "{{no-escape @key}}"
  {{/each}}

  !insertmacro SetInstallStep "Etapa 3 de 4" "Configurando atalhos e sistema..."

  {{#each file_associations as |association| ~}}
    {{#each association.ext as |ext| ~}}
      !insertmacro APP_ASSOCIATE "{{ext}}" "{{or association.name ext}}" "{{association-description association.description ext}}" "$INSTDIR\${MAINBINARYNAME}.exe,0" "Open with ${PRODUCTNAME}" "$INSTDIR\${MAINBINARYNAME}.exe $\"%1$\""
    {{/each}}
  {{/each}}

  {{#each deep_link_protocols as |protocol| ~}}
    WriteRegStr SHCTX "Software\Classes\{{protocol}}" "URL Protocol" ""
    WriteRegStr SHCTX "Software\Classes\{{protocol}}" "" "URL:${BUNDLEID} protocol"
    WriteRegStr SHCTX "Software\Classes\{{protocol}}\DefaultIcon" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\",0"
    WriteRegStr SHCTX "Software\Classes\{{protocol}}\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
  {{/each}}

  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr SHCTX "${MANUPRODUCTKEY}" "" $INSTDIR

  !if "${INSTALLMODE}" == "both"
    WriteRegStr SHCTX "${UNINSTKEY}" $MultiUser.InstallMode 1
  !endif

  ReadRegStr $OldMainBinaryName SHCTX "${UNINSTKEY}" "MainBinaryName"
  ${If} $OldMainBinaryName != ""
  ${AndIf} $OldMainBinaryName != "${MAINBINARYNAME}.exe"
    Delete "$INSTDIR\$OldMainBinaryName"
  ${EndIf}

  WriteRegStr SHCTX "${UNINSTKEY}" "MainBinaryName" "${MAINBINARYNAME}.exe"
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayName" "${PRODUCTNAME}"
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayIcon" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\""
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr SHCTX "${UNINSTKEY}" "Publisher" "${MANUFACTURER}"
  WriteRegStr SHCTX "${UNINSTKEY}" "InstallLocation" "$\"$INSTDIR$\""
  WriteRegStr SHCTX "${UNINSTKEY}" "UninstallString" "$\"$INSTDIR\uninstall.exe$\""
  WriteRegDWORD SHCTX "${UNINSTKEY}" "NoModify" "1"
  WriteRegDWORD SHCTX "${UNINSTKEY}" "NoRepair" "1"

  ${GetSize} "$INSTDIR" "/M=uninstall.exe /S=0K /G=0" $InstalledSize $InstalledFileCount $InstalledDirCount
  IntOp $InstalledSize $InstalledSize + ${ESTIMATEDSIZE}
  IntFmt $InstalledSize "0x%08X" $InstalledSize
  WriteRegDWORD SHCTX "${UNINSTKEY}" "EstimatedSize" "$InstalledSize"

  !if "${HOMEPAGE}" != ""
    WriteRegStr SHCTX "${UNINSTKEY}" "URLInfoAbout" "${HOMEPAGE}"
    WriteRegStr SHCTX "${UNINSTKEY}" "URLUpdateInfo" "${HOMEPAGE}"
    WriteRegStr SHCTX "${UNINSTKEY}" "HelpLink" "${HOMEPAGE}"
  !endif

  Call CreateOrUpdateStartMenuShortcut
  ${If} $NoShortcutMode <> 1
    Call CreateOrUpdateDesktopShortcut
  ${EndIf}

  !insertmacro SetInstallStep "Etapa 4 de 4" "Finalizando instalação..."

  !ifmacrodef NSIS_HOOK_POSTINSTALL
    !insertmacro NSIS_HOOK_POSTINSTALL
  !endif

  SetAutoClose true
SectionEnd

Var LaunchArgs

Function .onInstSuccess
  ${If} $PassiveMode = 1
  ${OrIf} ${Silent}
    ${GetOptions} $CMDLINE "/R" $LaunchArgs
    ${IfNot} ${Errors}
      ${GetOptions} $CMDLINE "/ARGS" $LaunchArgs
      nsis_tauri_utils::RunAsUser "$INSTDIR\${MAINBINARYNAME}.exe" "$LaunchArgs"
    ${EndIf}
  ${EndIf}
FunctionEnd

Function un.onInit
  !insertmacro SetContext

  !if "${INSTALLMODE}" == "both"
    !insertmacro MULTIUSER_UNINIT
  !endif

  !insertmacro MUI_UNGETLANGUAGE

  ${GetOptions} $CMDLINE "/P" $PassiveMode
  ${IfNot} ${Errors}
    StrCpy $PassiveMode 1
  ${EndIf}

  ${GetOptions} $CMDLINE "/UPDATE" $UpdateMode
  ${IfNot} ${Errors}
    StrCpy $UpdateMode 1
  ${EndIf}

  ${GetOptions} $CMDLINE "/DELETEAPPDATA" $DeleteAppDataCheckboxState
  ${IfNot} ${Errors}
    StrCpy $DeleteAppDataCheckboxState 1
  ${EndIf}
FunctionEnd

Section Uninstall
  !ifmacrodef NSIS_HOOK_PREUNINSTALL
    !insertmacro NSIS_HOOK_PREUNINSTALL
  !endif

  !insertmacro CheckIfAppIsRunning "$INSTDIR\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"

  Delete "$INSTDIR\${MAINBINARYNAME}.exe"

  ; Delete resources
  {{#each resources}}
    Delete "$INSTDIR\{{this.[1]}}"
  {{/each}}
  {{#each resources_ancestors}}
    RMDir "$INSTDIR\{{this}}"
  {{/each}}

  ; Delete external binaries
  {{#each binaries}}
    Delete "$INSTDIR\{{this}}"
  {{/each}}

  ; Delete app associations
  {{#each file_associations as |association| ~}}
    {{#each association.ext as |ext| ~}}
      !insertmacro APP_UNASSOCIATE "{{ext}}" "{{or association.name ext}}"
    {{/each}}
  {{/each}}

  ; Delete deep links
  {{#each deep_link_protocols as |protocol| ~}}
    DeleteRegKey SHCTX "Software\Classes\{{protocol}}"
  {{/each}}

  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"

  ${If} $UpdateMode <> 1
    !insertmacro DeleteAppUserModelId

    !insertmacro MUI_STARTMENU_GETFOLDER Application $AppStartMenuFolder
    !insertmacro IsShortcutTarget "$SMPROGRAMS\$AppStartMenuFolder\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
    Pop $ShortcutTargetMatches
    ${If} $ShortcutTargetMatches = 1
      !insertmacro UnpinShortcut "$SMPROGRAMS\$AppStartMenuFolder\${PRODUCTNAME}.lnk"
      Delete "$SMPROGRAMS\$AppStartMenuFolder\${PRODUCTNAME}.lnk"
      RMDir "$SMPROGRAMS\$AppStartMenuFolder"
    ${EndIf}
    !insertmacro IsShortcutTarget "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
    Pop $ShortcutTargetMatches
    ${If} $ShortcutTargetMatches = 1
      !insertmacro UnpinShortcut "$SMPROGRAMS\${PRODUCTNAME}.lnk"
      Delete "$SMPROGRAMS\${PRODUCTNAME}.lnk"
    ${EndIf}

    !insertmacro IsShortcutTarget "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
    Pop $ShortcutTargetMatches
    ${If} $ShortcutTargetMatches = 1
      !insertmacro UnpinShortcut "$DESKTOP\${PRODUCTNAME}.lnk"
      Delete "$DESKTOP\${PRODUCTNAME}.lnk"
    ${EndIf}
  ${EndIf}

  !if "${INSTALLMODE}" == "both"
    DeleteRegKey SHCTX "${UNINSTKEY}"
  !else if "${INSTALLMODE}" == "perMachine"
    DeleteRegKey HKLM "${UNINSTKEY}"
  !else
    DeleteRegKey HKCU "${UNINSTKEY}"
  !endif

  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${PRODUCTNAME}"
  ${EndIf}

  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    DeleteRegKey SHCTX "${MANUPRODUCTKEY}"
    DeleteRegKey /ifempty SHCTX "${MANUKEY}"
    DeleteRegValue HKCU "${MANUPRODUCTKEY}" "Installer Language"
    DeleteRegKey /ifempty HKCU "${MANUPRODUCTKEY}"
    DeleteRegKey /ifempty HKCU "${MANUKEY}"
    SetShellVarContext current
    RmDir /r "$APPDATA\${BUNDLEID}"
    RmDir /r "$LOCALAPPDATA\${BUNDLEID}"
  ${EndIf}

  !ifmacrodef NSIS_HOOK_POSTUNINSTALL
    !insertmacro NSIS_HOOK_POSTUNINSTALL
  !endif

  ${If} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    SetAutoClose true
  ${EndIf}
SectionEnd

!if "${INSTALLMODE}" == "both"
Function SetMultiUserInstallLocation
  !if "${ARCH}" == "x86"
    ${If} $MultiUser.InstallMode == "AllUsers"
      StrCpy $INSTDIR "$PROGRAMFILES32\${PRODUCTNAME}"
    ${EndIf}
  !endif

  Call RestorePreviousInstallLocation
FunctionEnd
!endif

Function RestorePreviousInstallLocation
  ${If} $CmdLineInstallDir != ""
    StrCpy $INSTDIR $CmdLineInstallDir
    Return
  ${EndIf}

  ReadRegStr $PreviousInstallDir SHCTX "${MANUPRODUCTKEY}" ""
  StrCmp $PreviousInstallDir "" +2 0
    StrCpy $INSTDIR $PreviousInstallDir
FunctionEnd

Function Skip
  Abort
FunctionEnd

Function SkipIfPassive
  ${IfThen} $PassiveMode = 1  ${|} Abort ${|}
FunctionEnd

Function un.SkipIfPassive
  ${IfThen} $PassiveMode = 1  ${|} Abort ${|}
FunctionEnd
