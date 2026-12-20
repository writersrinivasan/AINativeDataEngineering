import type { Metadata } from "next";
import { ClientDemo } from "@/components/demo/ClientDemo";

export const metadata: Metadata = { title: "Client demo · Healthcare RAG, MCP & multi-agent" };

export default function DemoPage() {
  return <ClientDemo />;
}
