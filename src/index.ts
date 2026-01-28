#!/usr/bin/env node
/**
 * skylily-backup v1.0.0
 * Automated backup CLI for important directories
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join, basename } from 'path';

const c = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

const DEFAULT_BACKUP_DIR = process.env.HOME + '/.skylily/backups';
const DEFAULT_SOURCES = [
  '~/.clawdbot',
  '~/clawd/projects',
  '~/.ssh',
  '~/.config',
];

function expandPath(p: string): string {
  return p.replace(/^~/, process.env.HOME || '');
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + 'B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + 'GB';
}

function getTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function backup(sources: string[], destDir: string, compress: boolean): void {
  const timestamp = getTimestamp();
  const backupName = `backup-${timestamp}`;
  const backupPath = join(destDir, backupName);
  
  console.log(`\n${c.bright}${c.magenta}📦 Starting Backup${c.reset}`);
  console.log(`${c.dim}Destination: ${backupPath}${c.reset}\n`);
  
  mkdirSync(backupPath, { recursive: true });
  
  let totalSize = 0;
  let fileCount = 0;
  
  for (const src of sources) {
    const expanded = expandPath(src);
    if (!existsSync(expanded)) {
      console.log(`  ${c.yellow}⚠${c.reset} ${src} ${c.dim}(not found)${c.reset}`);
      continue;
    }
    
    const name = basename(expanded);
    const dest = join(backupPath, name);
    
    console.log(`  ${c.cyan}→${c.reset} ${src}`);
    
    try {
      execSync(`cp -R "${expanded}" "${dest}"`, { stdio: 'pipe' });
      const size = parseInt(execSync(`du -sk "${dest}" | cut -f1`, { encoding: 'utf8' })) * 1024;
      totalSize += size;
      fileCount++;
      console.log(`    ${c.green}✓${c.reset} ${formatSize(size)}`);
    } catch (e: any) {
      console.log(`    ${c.red}✗${c.reset} Failed: ${e.message}`);
    }
  }
  
  // Compress if requested
  if (compress && fileCount > 0) {
    console.log(`\n  ${c.cyan}Compressing...${c.reset}`);
    const tarFile = backupPath + '.tar.gz';
    execSync(`cd "${destDir}" && tar -czf "${backupName}.tar.gz" "${backupName}" && rm -rf "${backupName}"`, { stdio: 'pipe' });
    const compressedSize = statSync(tarFile).size;
    console.log(`    ${c.green}✓${c.reset} ${formatSize(compressedSize)} (${Math.round(compressedSize / totalSize * 100)}% of original)`);
  }
  
  console.log(`\n${c.green}✓ Backup complete${c.reset}`);
  console.log(`  ${c.dim}Files: ${fileCount} | Size: ${formatSize(totalSize)}${c.reset}\n`);
}

function list(destDir: string): void {
  console.log(`\n${c.bright}${c.magenta}📦 Backups${c.reset}`);
  console.log(`${c.dim}Location: ${destDir}${c.reset}\n`);
  
  if (!existsSync(destDir)) {
    console.log(`  ${c.dim}No backups yet${c.reset}\n`);
    return;
  }
  
  const files = readdirSync(destDir)
    .filter(f => f.startsWith('backup-'))
    .sort()
    .reverse();
  
  if (files.length === 0) {
    console.log(`  ${c.dim}No backups found${c.reset}\n`);
    return;
  }
  
  for (const file of files.slice(0, 10)) {
    const path = join(destDir, file);
    const stat = statSync(path);
    const size = stat.isDirectory() 
      ? parseInt(execSync(`du -sk "${path}" | cut -f1`, { encoding: 'utf8' })) * 1024
      : stat.size;
    console.log(`  ${file.padEnd(35)} ${formatSize(size).padStart(10)}`);
  }
  console.log('');
}

function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--version') || args.includes('-V')) {
    console.log('sky-backup v1.0.0');
    process.exit(0);
  }
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
${c.bright}${c.magenta}📦 sky-backup${c.reset}
${c.dim}Automated backup CLI${c.reset}

${c.cyan}Usage:${c.reset}
  sky-backup                      Backup default directories
  sky-backup <dir1> <dir2> ...    Backup specific directories
  sky-backup list                 List existing backups
  sky-backup clean [--keep N]     Remove old backups (keep N most recent)

${c.cyan}Options:${c.reset}
  --dest <dir>     Backup destination (default: ~/.skylily/backups)
  --compress       Create tar.gz archive
  --version        Show version
`);
    process.exit(0);
  }
  
  const destIdx = args.indexOf('--dest');
  const destDir = destIdx >= 0 ? expandPath(args[destIdx + 1]) : DEFAULT_BACKUP_DIR;
  const compress = args.includes('--compress');
  
  const cmd = args[0];
  
  if (cmd === 'list') {
    list(destDir);
  } else if (cmd === 'clean') {
    const keepIdx = args.indexOf('--keep');
    const keep = keepIdx >= 0 ? parseInt(args[keepIdx + 1]) : 5;
    console.log(`${c.yellow}Clean not implemented yet (keep ${keep})${c.reset}`);
  } else {
    // Backup
    const sources = args.filter(a => !a.startsWith('--') && a !== 'backup')
      .map(a => a.startsWith('/') || a.startsWith('~') ? a : process.cwd() + '/' + a);
    
    backup(sources.length > 0 ? sources : DEFAULT_SOURCES, destDir, compress);
  }
}

main();
