# Graphify Command Guide for LeadFlowX

## Overview
Graphify indexes the codebase to maintain context across AI sessions. This guide covers the essential commands.

## Setup (One-Time)

### 1. Configure API Keys
Set these in your Windows environment variables:
```powershell
# For Qwen API (recommended - cost-effective)
[System.Environment]::SetEnvironmentVariable("OPENAI_API_KEY", "your-qwen-key", "User")
[System.Environment]::SetEnvironmentVariable("OPENAI_BASE_URL", "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", "User")

# Or for OpenAI
[System.Environment]::SetEnvironmentVariable("OPENAI_API_KEY", "sk-...", "User")
```

### 2. Initial Extraction
```bash
# Full extraction with semantic analysis (uses LLM)
graphify extract . --as leadflowx --model qwen-plus

# AST-only extraction (no LLM, faster)
graphify extract . --as leadflowx --no-cluster
```

## Daily Commands

### Update Graph (After Code Changes)
```bash
# Quick update - AST only, no LLM needed
graphify update .

# Full update with semantic re-extraction
graphify extract . --as leadflowx --model qwen-plus
```

### Query the Graph
```bash
# Ask questions about the codebase
graphify query "How does the email sequence processor work?"

# Find path between two components
graphify path "email-sender.ts" "sequence-processor.ts"

# Explain a specific file/module
graphify explain "queue-processor.ts"
```

### Check Status
```bash
# View graph statistics
graphify diagnose multigraph

# Check if update is needed
graphify check-update .
```

## When to Run Commands

| Scenario | Command |
|----------|---------|
| After pulling new code | `graphify update .` |
| After major refactoring | `graphify extract . --as leadflowx --model qwen-plus` |
| Before AI session | `graphify update .` (optional, ensures fresh context) |
| When AI seems confused | `graphify query "explain [feature]"` to verify indexing |

## Models

| Model | Use Case | Cost |
|-------|----------|------|
| `qwen-plus` | Default semantic extraction | Low |
| `qwen-turbo` | Fast, cheaper extraction | Very Low |
| `gpt-4o-mini` | High quality extraction | Medium |

## Troubleshooting

### "No code-graph topology changes detected"
Normal - means no code files changed since last extraction.

### "All semantic chunks failed"
Check your API key and base URL:
```bash
echo %OPENAI_API_KEY%
echo %OPENAI_BASE_URL%
```

### Force Re-extraction
```bash
graphify extract . --as leadflowx --force --model qwen-plus
```

## Integration with AI Sessions

Graphify automatically provides context to AI assistants. No manual steps needed during sessions - just ask questions about the codebase naturally.

---

*Last updated: June 2026*
