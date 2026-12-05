import { appendFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

const appName = 'Universal Video Downloader';

export function appDataDir() {
  if (process.platform === 'win32') return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), appName);
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', appName);
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), appName);
}

export function logDir() {
  if (process.platform === 'win32') return join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), appName, 'Logs');
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Logs', appName);
  return join(process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), appName);
}

export function downloadsDir() {
  return join(process.env.XDG_DOWNLOAD_DIR || join(homedir(), 'Downloads'));
}

export function ensureFolder(path: string) {
  const absolute = resolve(path);
  if (!isAbsoluteExistingDirectory(absolute)) throw new Error('Selected path is not a folder');
  return absolute;
}

function isAbsoluteExistingDirectory(path: string) {
  return existsSync(path) && statSync(path).isDirectory();
}

function commandOutput(command: string, args: string[]) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error('Folder selection cancelled');
  return result.stdout.trim();
}

export function chooseFolder() {
  let selected = '';
  if (process.platform === 'darwin') {
    selected = commandOutput('/usr/bin/osascript', ['-e', 'tell application "Finder" to set chosenFolder to choose folder with prompt "Choose a download folder"\nPOSIX path of chosenFolder']);
  } else if (process.platform === 'win32') {
    selected = commandOutput('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; $dialog = New-Object System.Windows.Forms.FolderBrowserDialog; if ($dialog.ShowDialog() -eq "OK") { $dialog.SelectedPath }']);
  } else {
    try {
      selected = commandOutput('zenity', ['--file-selection', '--directory', '--title=Choose a download folder']);
    } catch {
      selected = commandOutput('kdialog', ['--getexistingdirectory', homedir()]);
    }
  }
  const path = ensureFolder(selected);
  return { ok: true, path };
}

export function openPath(path: string, reveal = false) {
  let command: string;
  let args: string[];
  if (process.platform === 'darwin') {
    command = '/usr/bin/open';
    args = reveal ? ['-R', path] : [path];
  } else if (process.platform === 'win32') {
    command = reveal ? 'explorer.exe' : 'cmd.exe';
    args = reveal ? ['/select,', path] : ['/c', 'start', '', path];
  } else {
    command = 'xdg-open';
    args = [reveal ? dirname(path) : path];
  }
  const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true });
  child.unref();
}

export function logFile() {
  const directory = logDir();
  mkdirSync(directory, { recursive: true });
  return join(directory, 'native-host.log');
}

export function appendLog(file: string, message: string) {
  appendFileSync(file, `[${new Date().toISOString()}] ${message}\n`);
}
