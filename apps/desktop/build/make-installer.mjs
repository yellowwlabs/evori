// Builds Surf-Setup-1.0.0-x64.exe using NSIS (makensis.exe) from release/win-unpacked
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.join(rootDir, 'release');
const unpackedDir = process.env.SURF_UNPACKED_DIR
  ? path.resolve(process.env.SURF_UNPACKED_DIR)
  : path.join(releaseDir, 'win-unpacked');
const outExe = path.join(releaseDir, 'Surf-Setup-1.0.0-x64.exe');
const iconPath = path.join(__dirname, 'icon.ico');

if (!fs.existsSync(unpackedDir)) {
  throw new Error('release/win-unpacked does not exist. Run electron-builder --dir first.');
}

// Embed Surf icon.ico directly into Surf.exe if rcedit-x64.exe is cached
const winCodeSignCache = path.join(os.homedir(), 'AppData', 'Local', 'electron-builder', 'Cache', 'winCodeSign');
const surfExe = path.join(unpackedDir, 'Surf.exe');
if (fs.existsSync(winCodeSignCache) && fs.existsSync(surfExe) && fs.existsSync(iconPath)) {
  for (const entry of fs.readdirSync(winCodeSignCache)) {
    const rcedit = path.join(winCodeSignCache, entry, 'rcedit-x64.exe');
    if (fs.existsSync(rcedit)) {
      try {
        execFileSync(rcedit, [surfExe, '--set-icon', iconPath], { stdio: 'inherit' });
        console.log('Embedded icon.ico into Surf.exe');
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

const nsiPath = path.join(releaseDir, 'surf-installer.nsi');
const nsiScript = `
!include "MUI2.nsh"

Name "Surf"
OutFile "${outExe.replace(/\\/g, '\\\\')}"
InstallDir "$LOCALAPPDATA\\Programs\\Surf"
InstallDirRegKey HKCU "Software\\Surf" "InstallDir"
RequestExecutionLevel user
SetCompressor zlib

!define MUI_ICON "${iconPath.replace(/\\/g, '\\\\')}"
!define MUI_UNICON "${iconPath.replace(/\\/g, '\\\\')}"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\\Surf.exe"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "Surf" SecMain
  SetOutPath "$INSTDIR"
  File /r "${unpackedDir.replace(/\\/g, '\\\\')}\\*.*"

  WriteRegStr HKCU "Software\\Surf" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Surf" "DisplayName" "Surf"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Surf" "UninstallString" '"$INSTDIR\\Uninstall Surf.exe"'
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Surf" "DisplayIcon" "$INSTDIR\\Surf.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Surf" "Publisher" "Surf"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Surf" "DisplayVersion" "1.0.0"

  ; Register surf:// protocol
  WriteRegStr HKCU "Software\\Classes\\surf" "" "URL:Surf Protocol"
  WriteRegStr HKCU "Software\\Classes\\surf" "URL Protocol" ""
  WriteRegStr HKCU "Software\\Classes\\surf\\DefaultIcon" "" "$INSTDIR\\Surf.exe,0"
  WriteRegStr HKCU "Software\\Classes\\surf\\shell\\open\\command" "" '"$INSTDIR\\Surf.exe" "%1"'

  CreateDirectory "$SMPROGRAMS\\Surf"
  CreateShortcut "$SMPROGRAMS\\Surf\\Surf.lnk" "$INSTDIR\\Surf.exe" "" "$INSTDIR\\Surf.exe" 0
  CreateShortcut "$SMPROGRAMS\\Surf\\Uninstall Surf.lnk" "$INSTDIR\\Uninstall Surf.exe"
  CreateShortcut "$DESKTOP\\Surf.lnk" "$INSTDIR\\Surf.exe" "" "$INSTDIR\\Surf.exe" 0

  WriteUninstaller "$INSTDIR\\Uninstall Surf.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\\Surf.lnk"
  RMDir /r "$SMPROGRAMS\\Surf"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Surf"
  DeleteRegKey HKCU "Software\\Surf"
  DeleteRegKey HKCU "Software\\Classes\\surf"
SectionEnd
`;

fs.writeFileSync(nsiPath, nsiScript, 'utf8');
if (fs.existsSync(outExe)) fs.unlinkSync(outExe);
execFileSync(makensis, ['/V2', nsiPath], { stdio: 'inherit' });
fs.unlinkSync(nsiPath);
console.log('Created Windows installer:', outExe);
