import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Context Budget Visualizer",
  description:
    "Visualize how an LLM's context window is shared across system prompt, history, documents, and reserved output — with live BPE token counts.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
