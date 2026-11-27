import { createClearLedgerMcpHttpHandler } from "@/lib/mcp-server";

const handler = createClearLedgerMcpHttpHandler();

export { handler as GET, handler as POST, handler as DELETE };
