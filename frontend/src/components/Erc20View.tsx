import React, { useMemo, useState } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { encodeFunctionData } from "viem";

import MiniAbi from "@/abi/MiniLimitOrder.json";
import TimeAbi from "@/abi/TimePred.json";
import PriceAbi from "@/abi/PricePred.json";
import ERC20Abi from "@/abi/ERC20.json";
import addresses from "../../addresses.local.json";



import { Order, predicatesHash, PredicateCall } from "@/lib/utils";

export default function Erc20View({ addresses }: { addresses: any }) {
  const { address } = useAccount();
  const { data: wallet } = useWalletClient();

  const [status, setStatus] = useState("");
  const [maker, setMaker] = useState("");
  const [amountSell, setAmountSell] = useState("100");      
  const [amountBuy, setAmountBuy] = useState("300000");     
  const [expiryMins, setExpiryMins] = useState("30");
  const [useTimePred, setUseTimePred] = useState(true);
  const [usePricePred, setUsePricePred] = useState(true);

  const sellToken = addresses.MockERC20A as `0x${string}`;
  const buyToken  = addresses.MockERC20B as `0x${string}`;

  const expireTs = useMemo(
    () => BigInt(Math.floor(Date.now()/1000) + (parseInt(expiryMins || "0") * 60)),
    [expiryMins]
  );

  // Build predicate calls
  const calls: PredicateCall[] = useMemo(() => {
    const out: PredicateCall[] = [];
    if (useTimePred) {
      const data = encodeFunctionData({
        abi: TimeAbi as any,
        functionName: "isBefore",
        args: [expireTs],
      });
      out.push({ target: addresses.TimePred, data });
    }
    if (usePricePred) {
      
      const threshold = BigInt(Math.floor(Number(amountBuy))) * 10n ** 12n;
      const data = encodeFunctionData({
        abi: PriceAbi as any,
        functionName: "isPriceGte",
        args: [addresses.PriceOracle, threshold],
      });
      out.push({ target: addresses.PricePred, data });
    }
    return out;
  }, [useTimePred, usePricePred, expireTs, amountBuy, addresses]);

  const predHash = useMemo(() => predicatesHash(calls), [calls]);

  const order: Order = useMemo(() => ({
    maker: maker as `0x${string}`,
    sell: { aType: 0, token: sellToken, tokenId: 0n, amount: BigInt(Math.floor(Number(amountSell)))*10n**18n },
    buy:  { aType: 0, token: buyToken,  tokenId: 0n, amount: BigInt(Math.floor(Number(amountBuy)))*10n**12n },
    expiry: expireTs,
    salt: `0x${crypto.getRandomValues(new Uint8Array(32)).reduce((s,b)=>s+b.toString(16).padStart(2,'0'),"")}` as any,
    predicatesHash: predHash
  }), [maker, sellToken, buyToken, amountSell, amountBuy, expireTs, predHash]);

  const domain = useMemo(() => ({
    name: "MiniLimitOrder",
    version: "1",
    chainId: 1337,
    verifyingContract: addresses.MiniLimitOrder as `0x${string}`
  }), [addresses]);

  const types = {
    Asset: [
      { name: "aType", type: "uint8" },
      { name: "token", type: "address" },
      { name: "tokenId", type: "uint256" },
      { name: "amount", type: "uint256" },
    ],
    Order: [
      { name: "maker", type: "address" },
      { name: "sell", type: "Asset" },
      { name: "buy", type: "Asset" },
      { name: "expiry", type: "uint256" },
      { name: "salt", type: "bytes32" },
      { name: "predicatesHash", type: "bytes32" },
    ]
  } as const;

  async function approve() {
    if (!wallet) return;
    const to = addresses.MiniLimitOrder as `0x${string}`;
    await wallet.writeContract({ abi: ERC20Abi as any, address: sellToken, functionName: "approve", args: [to, (2n**255n-1n)] });
    await wallet.writeContract({ abi: ERC20Abi as any, address: buyToken,  functionName: "approve", args: [to, (2n**255n-1n)] });
    setStatus("Approved TKA/TKB to MiniLimitOrder.");
  }

  async function signOrder() {
    if (!wallet) return;
    const sig = await wallet.signTypedData({
      domain, types: types as any, primaryType: "Order", message: order as any
    });
    return sig;
  }

  async function fill() {
    if (!wallet || !address) return;
    const sig = await signOrder(); if (!sig) return;
    const r = ("0x" + sig.slice(2, 66)) as `0x${string}`;
    const s = ("0x" + sig.slice(66, 130)) as `0x${string}`;
    const v = parseInt(sig.slice(130, 132), 16);

    await wallet.writeContract({
      abi: MiniAbi as any,
      address: addresses.MiniLimitOrder,
      functionName: "fill",
      args: [order as any, address, calls.map(c => c.target), calls.map(c => c.data), v, r, s]
    });
    setStatus("Fill tx sent.");
  }

  return (
    <section>
      
      <h3>ERC-20 Predicate Order</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label>Maker address <input value={maker} onChange={e=>setMaker(e.target.value)} placeholder="0xMaker..." /></label>
        <label>Sell amount (TKA) <input value={amountSell} onChange={e=>setAmountSell(e.target.value)} /></label>
        <label>Buy amount (TKB) <input value={amountBuy} onChange={e=>setAmountBuy(e.target.value)} /></label>
        <label>Expiry (minutes) <input value={expiryMins} onChange={e=>setExpiryMins(e.target.value)} /></label>
        <label><input type="checkbox" checked={useTimePred} onChange={e=>setUseTimePred(e.target.checked)} /> Time predicate</label>
        <label><input type="checkbox" checked={usePricePred} onChange={e=>setUsePricePred(e.target.checked)} /> Price predicate</label>
      </div>
      <p style={{wordBreak:"break-all"}}>Predicates hash: {predHash}</p>
      <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
        <button onClick={approve} style={{ padding: "8px 12px" }}>Approve Tokens</button>
        <button onClick={fill} style={{ padding: "8px 12px" }}>Sign & Fill</button>
      </div>
      <p style={{ marginTop: 10 }}>{status}</p>
    </section>
  );
}
