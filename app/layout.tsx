import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "AI-Native for Data Engineers · Lab & Trainer Kit",
  description: "Hands-on AIDLC labs for Banking and Healthcare: data agents, RAG, MCP, multi-agent HITL, governance, MDM and tokenomics.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
