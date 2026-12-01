// Builds Evori-Setup-1.0.0-x64.exe using NSIS (makensis.exe) from release/win-unpacked
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.join(rootDir, 'release');
const unpackedDir = process.env.EVORI_UNPACKED_DIR
  ? path.resolve(process.env.EVORI_UNPACKED_DIR)
  : path.join(releaseDir, 'win-unpacked');
const outExe = path.join(releaseDir, 'Evori-Setup-1.0.0-x64.exe');
const iconPath = path.join(__dirname, 'icon.ico');

if (!fs.existsSync(unpackedDir)) {
  throw new Error('release/win-unpacked does not exist. Run electron-builder --dir first.');
}

// Embed Evori icon.ico directly into Evori.exe if rcedit-x64.exe is cached
const winCodeSignCache = path.join(os.homedir(), 'AppData', 'Local', 'electron-builder', 'Cache', 'winCodeSign');
const evoriExe = path.join(unpackedDir, 'Evori.exe');
if (fs.existsSync(winCodeSignCache) && fs.existsSync(evoriExe) && fs.existsSync(iconPath)) {
  for (const entry of fs.readdirSync(winCodeSignCache)) {
    const rcedit = path.join(winCodeSignCache, entry, 'rcedit-x64.exe');
    if (fs.existsSync(rcedit)) {
      try {
        execFileSync(rcedit, [evoriExe, '--set-icon', iconPath], { stdio: 'inherit' });
        console.log('Embedded icon.ico into Evori.exe');
      } catch (e) {
        console.warn('Warning: could not run rcedit-x64.exe:', e?.message || e);
      }
      break;
    }
  }
}

const cacheBase = path.join(os.homedir(), 'AppData', 'Local', 'electron-builder', 'Cache', 'nsis');
let makensis = '';
if (fs.existsSync(cacheBase)) {
  for (const entry of fs.readdirSync(cacheBase)) {
    const candidate = path.join(cacheBase, entry, 'makensis.exe');
    if (fs.existsSync(candidate)) {
      makensis = candidate;
      break;
    }
  }
}

if (!makensis) {
  throw new Error('makensis.exe not found in electron-builder NSIS cache.');
}

const nsiPath = path.join(releaseDir, 'evori-installer.nsi');
const nsiScript = `
!include "MUI2.nsh"

Name "Evori"
OutFile "${outExe.replace(/\\/g, '\\\\')}"
InstallDir "$LOCALAPPDATA\\Programs\\Evori"
InstallDirRegKey HKCU "Software\\Evori" "InstallDir"
RequestExecutionLevel user
SetCompressor zlib

!define MUI_ICON "${iconPath.replace(/\\/g, '\\\\')}"
!define MUI_UNICON "${iconPath.replace(/\\/g, '\\\\')}"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\\Evori.exe"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "Evori" SecMain
  SetOutPath "$INSTDIR"
  File /r "${unpackedDir.replace(/\\/g, '\\\\')}\\*.*"

  WriteRegStr HKCU "Software\\Evori" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Evori" "DisplayName" "Evori"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Evori" "UninstallString" '"$INSTDIR\\Uninstall Evori.exe"'
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Evori" "DisplayIcon" "$INSTDIR\\Evori.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Evori" "Publisher" "Evori"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Evori" "DisplayVersion" "1.0.0"

  ; Register evori:// protocol
  WriteRegStr HKCU "Software\\Classes\\evori" "" "URL:Evori Protocol"
  WriteRegStr HKCU "Software\\Classes\\evori" "URL Protocol" ""
  WriteRegStr HKCU "Software\\Classes\\evori\\DefaultIcon" "" "$INSTDIR\\Evori.exe,0"
  WriteRegStr HKCU "Software\\Classes\\evori\\shell\\open\\command" "" '"$INSTDIR\\Evori.exe" "%1"'

  CreateDirectory "$SMPROGRAMS\\Evori"
  CreateShortcut "$SMPROGRAMS\\Evori\\Evori.lnk" "$INSTDIR\\Evori.exe" "" "$INSTDIR\\Evori.exe" 0
  CreateShortcut "$SMPROGRAMS\\Evori\\Uninstall Evori.lnk" "$INSTDIR\\Uninstall Evori.exe"
  CreateShortcut "$DESKTOP\\Evori.lnk" "$INSTDIR\\Evori.exe" "" "$INSTDIR\\Evori.exe" 0

  WriteUninstaller "$INSTDIR\\Uninstall Evori.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\\Evori.lnk"
  RMDir /r "$SMPROGRAMS\\Evori"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Evori"
  DeleteRegKey HKCU "Software\\Evori"
  DeleteRegKey HKCU "Software\\Classes\\evori"
SectionEnd
`;

fs.writeFileSync(nsiPath, nsiScript, 'utf8');
if (fs.existsSync(outExe)) fs.unlinkSync(outExe);
execFileSync(makensis, ['/V2', nsiPath], { stdio: 'inherit' });
fs.unlinkSync(nsiPath);
console.log('Created Windows installer:', outExe);
