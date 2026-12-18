# MCP Learning Project

See **[GUIDE.md](./GUIDE.md)** for the complete macOS Apple Silicon setup and step-by-step walkthrough.

Quick start:

```bash
npm install
npm run typecheck
npx @modelcontextprotocol/inspector npx tsx src/server/index.ts
```

Configure `.env` from `.env.example`, then:

```bash
npm run host -- "Use the add tool to calculate 125 + 375."
```
