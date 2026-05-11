#!/usr/bin/env node

/**
 * OpenClaw Memory Dashboard
 * Analyze, visualize, and manage OpenClaw agent memory systems
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// ── Colors ──────────────────────────────────────────────
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

function c(color, text) {
  return `${colors[color]}${text}${colors.reset}`;
}

// ── Utils ───────────────────────────────────────────────
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getAgeDays(filePath) {
  const stat = fs.statSync(filePath);
  const ageMs = Date.now() - stat.mtimeMs;
  return Math.floor(ageMs / (1000 * 60 * 60 * 24));
}

// ── Core Analysis ──────────────────────────────────────
function scanDirectory(dir, depth = 0, maxDepth = 4) {
  if (depth > maxDepth) return [];

  let results = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.name.startsWith('.') && depth === 0) continue;

      if (entry.isDirectory()) {
        results.push(...scanDirectory(fullPath, depth + 1, maxDepth));
      } else if (entry.isFile()) {
        const stat = fs.statSync(fullPath);
        results.push({
          path: fullPath,
          name: entry.name,
          size: stat.size,
          modified: stat.mtime,
          ageDays: getAgeDays(fullPath),
          extension: path.extname(entry.name),
        });
      }
    }
  } catch (err) {
    // Skip inaccessible directories
  }
  return results;
}

function categorizeFile(filePath) {
  const relative = filePath.toLowerCase();
  if (relative.includes('episodic') || relative.includes('event')) return 'episodic';
  if (relative.includes('instruction') || relative.includes('rule')) return 'instruction';
  if (relative.includes('persona') || relative.includes('identity') || relative.includes('soul')) return 'persona';
  if (relative.includes('scene')) return 'scene';
  if (relative.includes('conversation') || relative.includes('dialogue')) return 'conversation';
  if (relative.endsWith('.md') && (relative.includes('memory') || relative.includes('log'))) return 'memory-log';
  return 'other';
}

function analyzeAgent(agentDir) {
  const agentName = path.basename(agentDir);
  const files = scanDirectory(agentDir);

  // Core config files
  const configFiles = ['SOUL.md', 'IDENTITY.md', 'USER.md', 'TOOLS.md'];
  const configStatus = {};
  for (const cf of configFiles) {
    configStatus[cf] = fs.existsSync(path.join(agentDir, cf));
  }

  // Categorize all files
  const categories = {};
  const stats = {
    totalFiles: files.length,
    totalSize: 0,
    staleFiles: 0,
    largeFiles: 0,
    avgAge: 0,
  };

  for (const file of files) {
    stats.totalSize += file.size;
    const cat = categorizeFile(file.path);
    categories[cat] = (categories[cat] || 0) + 1;

    if (file.ageDays > 30) stats.staleFiles++;
    if (file.size > 10 * 1024) stats.largeFiles++;
    stats.avgAge += file.ageDays;
  }

  if (files.length > 0) stats.avgAge = Math.round(stats.avgAge / files.length);

  // Health score calculation
  let healthScore = 100;
  healthScore -= Math.min(20, stats.staleFiles * 2);  // Stale penalty
  healthScore -= Math.min(15, stats.largeFiles * 5);  // Large file penalty
  const configMissing = configFiles.filter(cf => !configStatus[cf]).length;
  healthScore -= configMissing * 5;                    // Missing config penalty
  if (stats.totalFiles === 0) healthScore -= 30;       // Empty agent penalty
  healthScore = Math.max(0, Math.min(100, healthScore));

  // Generate recommendations
  const recommendations = [];
  if (stats.staleFiles > 0) recommendations.push(`Prune ${stats.staleFiles} stale memories (last modified >30 days)`);
  if (stats.largeFiles > 0) recommendations.push(`Consolidate ${stats.largeFiles} large memories (>10KB) into summaries`);
  if (configMissing > 0) recommendations.push(`Add missing config files: ${configFiles.filter(cf => !configStatus[cf]).join(', ')}`);
  if (stats.totalFiles > 100) recommendations.push('Consider archiving old memories to reduce token usage');

  return {
    agentName,
    configStatus,
    categories,
    stats,
    healthScore,
    recommendations,
    files,
  };
}

function findAgents(baseDir) {
  const agents = [];
  const agentsDir = path.join(baseDir, 'agents');
  if (!fs.existsSync(agentsDir)) return agents;

  try {
    const entries = fs.readdirSync(agentsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        const agentPath = path.join(agentsDir, entry.name);
        if (fs.existsSync(path.join(agentPath, 'SOUL.md')) || fs.existsSync(path.join(agentPath, 'IDENTITY.md'))) {
          agents.push(agentPath);
        }
      }
    }
  } catch (err) {
    // Skip
  }
  return agents;
}

// ── Reporters ───────────────────────────────────────────
function printAnalysis(analysis) {
  const { agentName, configStatus, categories, stats, healthScore, recommendations } = analysis;

  console.log('');
  console.log(c('bold', c('cyan', '=== OpenClaw Memory Analysis ===')));
  console.log(c('bold', `Agent: ${agentName}`));
  console.log(c('gray', '─'.repeat(42)));

  // Health score with color
  const healthColor = healthScore >= 80 ? 'green' : healthScore >= 60 ? 'yellow' : 'red';
  console.log(`Health Score:        ${c('bold', c(healthColor, `${healthScore}/100`))}`);

  console.log('');
  console.log(c('bold', 'Configuration:'));
  for (const [file, exists] of Object.entries(configStatus)) {
    console.log(`  ${exists ? c('green', '✅') : c('red', '❌')} ${file}`);
  }

  console.log('');
  console.log(c('bold', 'Memory Stats:'));
  console.log(`  Total Files:        ${stats.totalFiles}`);
  console.log(`  Total Size:         ${formatBytes(stats.totalSize)}`);
  console.log(`  Stale Files (>30d): ${stats.staleFiles > 0 ? c('yellow', String(stats.staleFiles)) : c('green', '0')}`);
  console.log(`  Large Files (>10KB):${stats.largeFiles > 0 ? c('yellow', String(stats.largeFiles)) : c('green', '0')}`);
  console.log(`  Average Age:        ${stats.avgAge} days`);

  console.log('');
  console.log(c('bold', 'Categories:'));
  const catEmojis = {
    episodic: '📝', instruction: '📋', persona: '🎭',
    scene: '🎬', conversation: '💬', 'memory-log': '📊', other: '📁',
  };
  const sortedCats = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  for (const [cat, count] of sortedCats) {
    const emoji = catEmojis[cat] || '📁';
    const bar = '█'.repeat(Math.min(30, Math.round(count / (stats.totalFiles || 1) * 30)));
    console.log(`  ${emoji} ${cat.padEnd(15)} ${c('cyan', bar.padEnd(30))} ${count}`);
  }

  if (recommendations.length > 0) {
    console.log('');
    console.log(c('bold', 'Recommendations:'));
    for (const rec of recommendations) {
      console.log(`  ${c('yellow', '⚠️')}  ${rec}`);
    }
  }

  console.log('');
}

function printHealthCheck(analysis) {
  const { agentName, healthScore, stats, recommendations } = analysis;

  console.log('');
  const healthColor = healthScore >= 80 ? 'green' : healthScore >= 60 ? 'yellow' : 'red';
  const healthLabel = healthScore >= 80 ? 'GOOD' : healthScore >= 60 ? 'FAIR' : 'POOR';

  console.log(`${c(healthColor, '🟢')} Memory System Health: ${c('bold', c(healthColor, healthLabel))} (${healthScore}/100)`);
  console.log('');

  // Config check
  const hasConfig = analysis.configStatus.SOUL.md;
  if (hasConfig) {
    console.log(c('green', '  ✅') + ' Agent configuration is valid');
  } else {
    console.log(c('red', '  ❌') + ' Missing SOUL.md - agent may lack personality');
  }

  // Stale check
  if (stats.staleFiles === 0) {
    console.log(c('green', '  ✅') + ' No stale memories detected');
  } else {
    console.log(c('yellow', '  ⚠️ ') + `${stats.staleFiles} stale memories (last accessed >30 days)`);
  }

  // Size check
  if (stats.largeFiles === 0) {
    console.log(c('green', '  ✅') + ' All memories within recommended size');
  } else {
    console.log(c('yellow', '  ⚠️ ') + `${stats.largeFiles} memories exceed recommended size (10KB)`);
  }

  // Token estimate
  const estimatedTokens = Math.round(stats.totalSize / 4);
  console.log(c('gray', '  ℹ️ ') + `Estimated token usage: ~${estimatedTokens.toLocaleString()} tokens`);

  console.log('');
}

function exportJSON(analysis, outputPath) {
  const output = {
    agent: analysis.agentName,
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    summary: {
      totalMemories: analysis.stats.totalFiles,
      totalSize: formatBytes(analysis.stats.totalSize),
      totalSizeBytes: analysis.stats.totalSize,
      healthScore: analysis.healthScore,
      staleMemories: analysis.stats.staleFiles,
      largeMemories: analysis.stats.largeFiles,
      averageAgeDays: analysis.stats.avgAge,
    },
    categories: analysis.categories,
    configuration: analysis.configStatus,
    recommendations: analysis.recommendations,
    topFiles: analysis.files
      .sort((a, b) => b.size - a.size)
      .slice(0, 20)
      .map(f => ({
        path: f.path,
        size: formatBytes(f.size),
        ageDays: f.ageDays,
        category: categorizeFile(f.path),
      })),
  };

  const jsonStr = JSON.stringify(output, null, 2);
  if (outputPath) {
    fs.writeFileSync(outputPath, jsonStr);
    console.log(c('green', '✓') + ` JSON report saved: ${outputPath}`);
  } else {
    console.log(jsonStr);
  }
}

function exportCSV(analysis, outputPath) {
  let csv = 'File,Size (bytes),Age (days),Category,Modified\n';
  for (const file of analysis.files.sort((a, b) => b.size - a.size)) {
    const escapedPath = `"${file.path.replace(/"/g, '""')}"`;
    csv += `${escapedPath},${file.size},${file.ageDays},${categorizeFile(file.path)},${file.modified.toISOString()}\n`;
  }

  if (outputPath) {
    fs.writeFileSync(outputPath, csv);
    console.log(c('green', '✓') + ` CSV report saved: ${outputPath}`);
  } else {
    console.log(csv);
  }
}

function exportHTML(analysis, outputPath) {
  const catColors = {
    episodic: '#3498db', instruction: '#e74c3c', persona: '#9b59b6',
    scene: '#2ecc71', conversation: '#f39c12', 'memory-log': '#1abc9c', other: '#95a5a6',
  };

  const catData = Object.entries(analysis.categories)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, count]) => ({ cat, count, color: catColors[cat] || '#95a5a6' }));

  const total = analysis.stats.totalFiles || 1;
  const pieData = catData.map(c =>
    `${c.cat}: ${c.count} (${Math.round(c.count / total * 100)}%)`
  ).join(' | ');

  const healthColor = analysis.healthScore >= 80 ? '#27ae60' : analysis.healthScore >= 60 ? '#f39c12' : '#e74c3c';
  const healthWidth = analysis.healthScore;

  const topFilesHTML = analysis.files
    .sort((a, b) => b.size - a.size)
    .slice(0, 15)
    .map((f, i) => {
      const cat = categorizeFile(f.path);
      const barWidth = Math.round(f.size / (analysis.files[0]?.size || 1) * 100);
      const color = catColors[cat] || '#95a5a6';
      return `
        <tr>
          <td style="color:#95a5a6;width:30px">${i + 1}</td>
          <td style="max-width:400px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${path.basename(f.path)}</td>
          <td style="color:#bdc3c7">${formatBytes(f.size)}</td>
          <td style="color:#bdc3c7">${f.ageDays}d</td>
          <td><div style="background:${color};width:${barWidth}%;height:8px;border-radius:4px;min-width:2px"></div></td>
          <td style="color:#95a5a6;font-size:12px">${cat}</td>
        </tr>`;
    }).join('\n');

  const recsHTML = analysis.recommendations.map(r =>
    `<div style="background:#2c2c2c;border-left:3px solid #f39c12;padding:10px 14px;border-radius:0 8px 8px 0;margin-bottom:8px">
       <span style="color:#f39c12">⚠️</span> ${r}
     </div>`
  ).join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OpenClaw Memory Dashboard - ${analysis.agentName}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { background:#1a1a2e; color:#e0e0e0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; padding:40px; }
    .container { max-width:900px; margin:0 auto; }
    h1 { color:#e8c547; font-size:28px; margin-bottom:8px; }
    h2 { color:#e8c547; font-size:20px; margin:30px 0 15px; border-bottom:1px solid #333; padding-bottom:8px; }
    .subtitle { color:#95a5a6; margin-bottom:30px; font-size:14px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:16px; margin:20px 0; }
    .card { background:#16213e; border-radius:12px; padding:20px; border:1px solid #0f3460; }
    .card-label { color:#95a5a6; font-size:12px; text-transform:uppercase; letter-spacing:1px; margin-bottom:8px; }
    .card-value { font-size:28px; font-weight:bold; color:#e8c547; }
    .card-value.small { font-size:18px; }
    .health-bar { background:#2c2c2c; border-radius:8px; height:24px; overflow:hidden; margin:10px 0; }
    .health-fill { height:100%; border-radius:8px; transition:width 0.5s; }
    table { width:100%; border-collapse:collapse; margin:15px 0; }
    th { text-align:left; color:#95a5a6; font-size:12px; text-transform:uppercase; padding:8px; border-bottom:1px solid #333; }
    td { padding:8px; font-size:13px; border-bottom:1px solid #1a1a2e; }
    .footer { color:#555; font-size:12px; margin-top:40px; text-align:center; }
    a { color:#e8c547; text-decoration:none; }
    a:hover { text-decoration:underline; }
    .cat-legend { display:flex; gap:16px; flex-wrap:wrap; margin:10px 0; }
    .cat-item { display:flex; align-items:center; gap:6px; font-size:13px; }
    .cat-dot { width:12px; height:12px; border-radius:50%; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🧠 OpenClaw Memory Dashboard</h1>
    <p class="subtitle">Agent: <strong>${analysis.agentName}</strong> | Generated: ${new Date().toISOString().split('T')[0]}</p>

    <div class="grid">
      <div class="card">
        <div class="card-label">Health Score</div>
        <div class="card-value">${analysis.healthScore}<span style="font-size:16px;color:#95a5a6">/100</span></div>
        <div class="health-bar"><div class="health-fill" style="width:${healthWidth}%;background:${healthColor}"></div></div>
      </div>
      <div class="card">
        <div class="card-label">Total Memories</div>
        <div class="card-value">${analysis.stats.totalFiles}</div>
      </div>
      <div class="card">
        <div class="card-label">Total Size</div>
        <div class="card-value small">${formatBytes(analysis.stats.totalSize)}</div>
      </div>
      <div class="card">
        <div class="card-label">Avg Age</div>
        <div class="card-value small">${analysis.stats.avgAge} days</div>
      </div>
      <div class="card">
        <div class="card-label">Stale</div>
        <div class="card-value" style="color:${analysis.stats.staleFiles > 0 ? '#f39c12' : '#27ae60'}">${analysis.stats.staleFiles}</div>
      </div>
      <div class="card">
        <div class="card-label">Est. Tokens</div>
        <div class="card-value small">~${Math.round(analysis.stats.totalSize / 4).toLocaleString()}</div>
      </div>
    </div>

    <h2>📊 Category Distribution</h2>
    <div class="cat-legend">
      ${catData.map(c => `<div class="cat-item"><div class="cat-dot" style="background:${c.color}"></div>${c.cat} (${c.count})</div>`).join('')}
    </div>
    <div style="display:flex;gap:4px;height:30px;align-items:flex-end;margin:10px 0">
      ${catData.map(c => `<div style="background:${c.color};height:${Math.round(c.count / (catData[0]?.count || 1) * 100)}%;flex:${c.count};border-radius:3px 3px 0 0;min-width:4px;max-width:100px" title="${c.cat}: ${c.count}"></div>`).join('')}
    </div>

    <h2>📁 Top Files by Size</h2>
    <table>
      <tr><th>#</th><th>File</th><th>Size</th><th>Age</th><th></th><th>Category</th></tr>
      ${topFilesHTML}
    </table>

    ${analysis.recommendations.length > 0 ? `
    <h2>💡 Recommendations</h2>
    ${recsHTML}
    ` : ''}

    <div class="footer">
      Generated by <a href="https://github.com/miaoquai/openclaw-memory-dashboard">OpenClaw Memory Dashboard</a> |
      <a href="https://miaoquai.com">妙趣AI</a> - Your AI Marketing Operations Officer
    </div>
  </div>
</body>
</html>`;

  if (outputPath) {
    fs.writeFileSync(outputPath, html);
    console.log(c('green', '✓') + ` HTML dashboard saved: ${outputPath}`);
  } else {
    console.log(html);
  }
}

// ── CLI ─────────────────────────────────────────────────
function printHelp() {
  console.log('');
  console.log(c('bold', c('cyan', '🧠 OpenClaw Memory Dashboard')));
  console.log('');
  console.log('Usage:');
  console.log('  openclaw-memory-dashboard <command> [options]');
  console.log('');
  console.log('Commands:');
  console.log('  analyze <path>    Analyze agent memory and print report');
  console.log('  health <path>     Run health check on agent memory');
  console.log('  dashboard <path>  Generate HTML dashboard');
  console.log('  export <path>     Export memory data (JSON/CSV)');
  console.log('  scan <path>       Scan for all OpenClaw agents');
  console.log('');
  console.log('Options:');
  console.log('  --output, -o      Output file path');
  console.log('  --format, -f      Export format: json, csv, html (default: json)');
  console.log('  --help, -h        Show this help');
  console.log('');
  console.log('Examples:');
  console.log('  openclaw-memory-dashboard analyze ~/.openclaw/agents/my-agent');
  console.log('  openclaw-memory-dashboard dashboard ~/.openclaw -o report.html');
  console.log('  openclaw-memory-dashboard export ~/.openclaw --format csv -o data.csv');
  console.log('');
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }

  const command = args[0];
  const positionalArgs = args.filter(a => !a.startsWith('--') && !a.startsWith('-'));
  const options = {};
  for (let i = 1; i < args.length; i++) {
    if (args[i].startsWith('--output=') || args[i].startsWith('-o=')) {
      options.output = args[i].split('=')[1];
    } else if (args[i] === '--output' || args[i] === '-o') {
      options.output = args[++i];
    } else if (args[i].startsWith('--format=') || args[i].startsWith('-f=')) {
      options.format = args[i].split('=')[1];
    } else if (args[i] === '--format' || args[i] === '-f') {
      options.format = args[++i];
    }
  }

  const targetPath = positionalArgs[1] || path.join(os.homedir(), '.openclaw');

  switch (command) {
    case 'analyze': {
      if (!fs.existsSync(targetPath)) {
        console.error(c('red', `Error: Path not found: ${targetPath}`));
        process.exit(1);
      }
      // Check if it's a specific agent dir or base openclaw dir
      const isAgent = fs.existsSync(path.join(targetPath, 'SOUL.md')) ||
                      fs.existsSync(path.join(targetPath, 'IDENTITY.md'));

      if (isAgent) {
        const analysis = analyzeAgent(targetPath);
        printAnalysis(analysis);
      } else {
        // Scan all agents
        const agents = findAgents(targetPath);
        if (agents.length === 0) {
          console.error(c('red', 'No OpenClaw agents found. Make sure the path contains an agents/ directory.'));
          process.exit(1);
        }
        console.log(c('bold', `Found ${agents.length} agent(s):\n`));
        for (const agentPath of agents) {
          const analysis = analyzeAgent(agentPath);
          printAnalysis(analysis);
        }
      }
      break;
    }

    case 'health': {
      if (!fs.existsSync(targetPath)) {
        console.error(c('red', `Error: Path not found: ${targetPath}`));
        process.exit(1);
      }
      const isAgent = fs.existsSync(path.join(targetPath, 'SOUL.md')) ||
                      fs.existsSync(path.join(targetPath, 'IDENTITY.md'));

      if (isAgent) {
        const analysis = analyzeAgent(targetPath);
        printHealthCheck(analysis);
      } else {
        const agents = findAgents(targetPath);
        if (agents.length === 0) {
          console.error(c('red', 'No agents found.'));
          process.exit(1);
        }
        for (const agentPath of agents) {
          const analysis = analyzeAgent(agentPath);
          printHealthCheck(analysis);
        }
      }
      break;
    }

    case 'dashboard': {
      const outputPath = options.output || 'memory-dashboard.html';
      if (!fs.existsSync(targetPath)) {
        console.error(c('red', `Error: Path not found: ${targetPath}`));
        process.exit(1);
      }
      const isAgent = fs.existsSync(path.join(targetPath, 'SOUL.md')) ||
                      fs.existsSync(path.join(targetPath, 'IDENTITY.md'));

      if (isAgent) {
        const analysis = analyzeAgent(targetPath);
        exportHTML(analysis, outputPath);
      } else {
        const agents = findAgents(targetPath);
        if (agents.length === 0) {
          console.error(c('red', 'No agents found.'));
          process.exit(1);
        }
        // Use first agent for dashboard
        const analysis = analyzeAgent(agents[0]);
        exportHTML(analysis, outputPath);
      }
      break;
    }

    case 'export': {
      const format = options.format || 'json';
      if (!fs.existsSync(targetPath)) {
        console.error(c('red', `Error: Path not found: ${targetPath}`));
        process.exit(1);
      }
      const isAgent = fs.existsSync(path.join(targetPath, 'SOUL.md')) ||
                      fs.existsSync(path.join(targetPath, 'IDENTITY.md'));

      if (isAgent) {
        const analysis = analyzeAgent(targetPath);
        if (format === 'json') exportJSON(analysis, options.output);
        else if (format === 'csv') exportCSV(analysis, options.output);
        else if (format === 'html') exportHTML(analysis, options.output);
        else console.error(c('red', `Unknown format: ${format}`));
      } else {
        const agents = findAgents(targetPath);
        if (agents.length === 0) {
          console.error(c('red', 'No agents found.'));
          process.exit(1);
        }
        const analysis = analyzeAgent(agents[0]);
        if (format === 'json') exportJSON(analysis, options.output);
        else if (format === 'csv') exportCSV(analysis, options.output);
        else if (format === 'html') exportHTML(analysis, options.output);
        else console.error(c('red', `Unknown format: ${format}`));
      }
      break;
    }

    case 'scan': {
      if (!fs.existsSync(targetPath)) {
        console.error(c('red', `Error: Path not found: ${targetPath}`));
        process.exit(1);
      }
      const agents = findAgents(targetPath);
      if (agents.length === 0) {
        console.log('No OpenClaw agents found.');
        process.exit(0);
      }
      console.log(c('bold', `Found ${agents.length} OpenClaw agent(s):\n`));
      for (const agentPath of agents) {
        const analysis = analyzeAgent(agentPath);
        const healthColor = analysis.healthScore >= 80 ? 'green' : analysis.healthScore >= 60 ? 'yellow' : 'red';
        console.log(`  ${c('bold', analysis.agentName)}`);
        console.log(`    Path: ${agentPath}`);
        console.log(`    Files: ${analysis.stats.totalFiles} | Size: ${formatBytes(analysis.stats.totalSize)}`);
        console.log(`    Health: ${c(healthColor, analysis.healthScore + '/100')}`);
        console.log('');
      }
      break;
    }

    default:
      console.error(c('red', `Unknown command: ${command}`));
      console.log('Run with --help for usage information.');
      process.exit(1);
  }
}

main();
