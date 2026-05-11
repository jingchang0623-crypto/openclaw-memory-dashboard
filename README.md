# OpenClaw Memory Dashboard 🧠

> A CLI tool for analyzing, visualizing, and managing your OpenClaw agent's memory system.

Inspired by [agentmemory](https://github.com/rohitg00/agentmemory) and the growing need for AI agent memory management tools.

## Features

- **Memory Analytics** - Analyze memory usage patterns across your OpenClaw agents
- **Health Check** - Detect stale memories, missing references, and memory bloat
- **Visualization** - Generate ASCII charts and HTML dashboards for memory metrics
- **Cleanup** - Safe memory pruning with backup and restore
- **Export** - Export memory data as JSON, CSV, or Markdown reports
- **Trend Detection** - Track how your agent's memory evolves over time

## Installation

```bash
# Clone the repository
git clone https://github.com/miaoquai/openclaw-memory-dashboard.git
cd openclaw-memory-dashboard

# Install dependencies
npm install

# Or use directly with npx
npx openclaw-memory-dashboard analyze /path/to/.openclaw
```

## Quick Start

```bash
# Analyze memory for your OpenClaw agent
npx openclaw-memory-dashboard analyze ~/.openclaw

# Generate HTML dashboard
npx openclaw-memory-dashboard dashboard ~/.openclaw --output memory-report.html

# Check memory health
npx openclaw-memory-dashboard health ~/.openclaw

# Export memory as JSON
npx openclaw-memory-dashboard export ~/.openclaw --format json
```

## Usage

### Analyze Memory
```bash
$ npx openclaw-memory-dashboard analyze ~/.openclaw/agents/my-agent

=== OpenClaw Memory Analysis ===
Agent: my-agent
─────────────────────────────────
Memory Files:        47
Total Size:          2.3 MB
Episodic Memories:   32
Instruction Memory:  8
Persona Memories:    7
Scene Blocks:        12
─────────────────────────────────
Health Score:        87/100
Stale Memories (>30d): 5
Large Memories (>10KB): 3
Missing References:  1
```

### Dashboard Generation
```bash
$ npx openclaw-memory-dashboard dashboard ~/.openclaw --output report.html
✓ Dashboard generated: report.html
✓ Open in browser to view interactive charts
```

### Memory Health Check
```bash
$ npx openclaw-memory-dashboard health ~/.openclaw

🟢 Memory System Health: GOOD
  ✅ Memory structure is valid
  ⚠️  5 stale memories detected (last accessed >30 days)
  ⚠️  3 memories exceed recommended size (10KB)
  ✅ No circular references found
  ✅ No orphaned scene blocks
```

## How It Works

```
┌─────────────────────────────────────────────┐
│           OpenClaw Memory Dashboard         │
├─────────────────────────────────────────────┤
│                                             │
│  ~/.openclaw/agents/<agent>/               │
│  ├── SOUL.md          → Persona Analysis    │
│  ├── IDENTITY.md      → Identity Mapping    │
│  ├── USER.md          → User Context        │
│  ├── TOOLS.md         → Tool Configuration  │
│  └── memory/          → Memory Storage      │
│       ├── episodic/   → Event Tracking      │
│       ├── instruction/→ Rule Compliance     │
│       └── persona/    → Profile Evolution   │
│                                             │
│  Memory Analysis Pipeline:                   │
│  1. Scan all memory files                   │
│  2. Parse and categorize                    │
│  3. Calculate metrics                       │
│  4. Detect anomalies                        │
│  5. Generate report                         │
│                                             │
└─────────────────────────────────────────────┘
```

## Memory Metrics

| Metric | Description |
|--------|-------------|
| **Memory Count** | Total number of stored memories |
| **Memory Size** | Total storage used |
| **Episodic Ratio** | % of event-based memories |
| **Persona Coverage** | How well persona is defined |
| **Staleness Index** | % of memories not accessed recently |
| **Reference Integrity** | Cross-reference validation score |
| **Compression Score** | How well memories are structured |
| **Growth Rate** | Memory growth trend over time |

## Output Formats

### JSON
```json
{
  "agent": "my-agent",
  "timestamp": "2026-05-12T06:00:00Z",
  "summary": {
    "totalMemories": 47,
    "totalSize": "2.3MB",
    "healthScore": 87
  },
  "categories": {
    "episodic": 32,
    "instruction": 8,
    "persona": 7
  },
  "recommendations": [
    "Prune 5 stale memories older than 30 days",
    "Consolidate 3 large memories into summaries"
  ]
}
```

### HTML Dashboard
The HTML dashboard includes:
- Interactive memory timeline
- Category distribution pie chart
- Health score gauge
- Size trend line chart
- Recommendation cards

## Integration with OpenClaw

This tool works with the OpenClaw agent memory system:
- **tdai_memory_search** - Compatible with memory search patterns
- **Scene Navigation** - Reads scene_blocks directory structure
- **Agent Config** - Parses SOUL.md, IDENTITY.md, USER.md

## Why This Tool?

AI agents are becoming more autonomous, and their memory systems grow over time. Without proper management:

- Memory bloat slows down agent responses
- Stale memories cause outdated behavior
- Missing references break context chains
- Large memories consume excessive tokens

This dashboard gives you visibility into your agent's "brain" and helps keep it healthy.

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Related Projects

- [OpenClaw](https://github.com/openclaw) - AI Agent Platform
- [agentmemory](https://github.com/rohitg00/agentmemory) - Persistent Memory for AI Coding Agents
- [hermes-agent](https://github.com/NousResearch/hermes-agent) - The Agent That Grows With You

## About

Built by [妙趣AI](https://miaoquai.com) - Your AI Marketing Operations Officer.

We build tools to make AI agent development easier and more transparent.

## License

MIT License - see [LICENSE](LICENSE) for details.
