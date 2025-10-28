import React, { useState } from "react";
import dynamic from "next/dynamic";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import addresses from "../../addresses.local.json";

const Erc20View   = dynamic(() => import("../components/Erc20View"),   { ssr: false });
const Erc1155View = dynamic(() => import("../components/Erc1155View"), { ssr: false });

export default function Home() {
  const [tab, setTab] = useState<"erc20" | "erc1155">("erc20");
  return (
    <main style={{ maxWidth: 980, margin: "40px auto", fontFamily: "system-ui", padding: 16 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Predicate PoC — MiniLimitOrder</h2>
        <ConnectButton />
      </header>
      <nav style={{ margin: "20px 0" }}>
        <button onClick={()=>setTab("erc20")}   style={{ padding: "8px 14px", marginRight: 8, borderRadius: 8, border: "1px solid #666", background: tab==="erc20"?"#333":"transparent", color: "#fff" }}>ERC-20</button>
        <button onClick={()=>setTab("erc1155")} style={{ padding: "8px 14px",            borderRadius: 8, border: "1px solid #666", background: tab==="erc1155"?"#333":"transparent", color: "#fff" }}>ERC-1155</button>
      </nav>
      {tab === "erc20" ? <Erc20View addresses={addresses as any} /> : <Erc1155View addresses={addresses as any} />}
    </main>
  );
}
