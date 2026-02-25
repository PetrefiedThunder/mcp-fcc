#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "mcp-fcc", version: "1.0.0" });

async function fcc(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FCC API ${res.status}: ${await res.text()}`);
  return res.json();
}

server.tool("broadband_map", "Get broadband availability data for an area", {
  latitude: z.number().describe("Latitude"),
  longitude: z.number().describe("Longitude"),
}, async ({ latitude, longitude }) => {
  const data = await fcc(`https://broadbandmap.fcc.gov/api/public/map/listAvailableFixedProvidersByLocation?latitude=${latitude}&longitude=${longitude}&speed=25&tech=3`);
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
});

server.tool("license_search", "Search FCC license database (ULS)", {
  query: z.string().describe("Licensee name or call sign"),
  limit: z.number().default(10),
}, async ({ query, limit }) => {
  const data = await fcc(`https://data.fcc.gov/api/license-view/basicSearch/getLicenses?searchValue=${encodeURIComponent(query)}&format=json&pageSize=${limit}`);
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
});

server.tool("spectrum_dashboard", "Get spectrum band information", {
  band: z.string().optional().describe("Frequency band (e.g., '700MHz', '2.4GHz')"),
}, async ({ band }) => {
  const url = band
    ? `https://data.fcc.gov/api/spectrum-view/services/advancedSearch/getSpectrumBands?frequencyFrom=0&frequencyTo=100000&format=json&searchValue=${encodeURIComponent(band)}`
    : `https://data.fcc.gov/api/spectrum-view/services/advancedSearch/getSpectrumBands?frequencyFrom=0&frequencyTo=100000&format=json`;
  const data = await fcc(url);
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
});

server.tool("consumer_complaints", "Search FCC consumer complaints data", {
  issue: z.string().optional().describe("Issue type (e.g., 'Robocalls', 'Billing')"),
  state: z.string().optional().describe("Two-letter state code"),
  method: z.string().optional().describe("Contact method (Phone, Internet, etc.)"),
  limit: z.number().default(10),
}, async ({ issue, state, method, limit }) => {
  const params = new URLSearchParams({ "$limit": String(limit) });
  if (issue) params.set("issue", issue);
  if (state) params.set("state", state);
  if (method) params.set("method", method);
  const data = await fcc(`https://opendata.fcc.gov/resource/sr6c-syda.json?${params}`);
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
});

server.tool("callsign_lookup", "Look up FCC call sign details", {
  callsign: z.string().describe("Call sign (e.g., KABC, W1AW)"),
}, async ({ callsign }) => {
  const data = await fcc(`https://data.fcc.gov/api/license-view/basicSearch/getLicenses?searchValue=${callsign}&format=json`);
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);
