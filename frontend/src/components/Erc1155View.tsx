import React, { useMemo, useState } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { encodeFunctionData } from "viem";

import MiniAbi from "@/abi/MiniLimitOrder.json";
import TimeAbi from "@/abi/TimePred.json";
import StateAbi from "@/abi/StatePred.json";
import ERC1155Abi from "@/abi/ERC1155.json";

import { Order, predicatesHash, PredicateCall } from "@/lib/utils";

export default function Erc1155View({ addresses }: { addresses: any }) {
  const { address } = useAccount();
  const { data: wallet } = useWalletClient();

  const [status, setStatus] = useState("");
  const [maker, setMaker] = useState("");
  const [id, setId] = useState("1");
  const [amount, setAmount] = useState("1");
  const [price, setPrice] = useState("1000"); // TKB
  const [expiryMins, setExpiryMins] = useState("30");
  const [requireTakerHolds, setRequireTakerHolds] = useState(true);
  const [useTimePred, setUseTimePred] = useState(true);

  const expireTs = useMemo(
    () => BigInt(Math.floor(Date.now()/1000) + (parseInt(expiryMins || "0") * 60)),
    [expiryMins]
  );

  const calls: PredicateCall[] = useMemo(() => {
    const out: PredicateCall[] = [];
    if (useTimePred) {
      const data = encodeFunctionData({ abi: TimeAbi as any, functionName: "isBefore", args: [expireTs] });
      out.push({ target: addresses.TimePred, data });
    }
    if (requireTakerHolds && address) {
      const data = encodeFunctionData({
        abi: StateAbi as any,
        functionName: "has1155Balance",
        args: [addresses.MockERC1155, address, BigInt(id), 1n]
      });
      out.push({ target: addresses.StatePred, data });
    }
    return out;
  }, [useTimePred, requireTakerHolds, expireTs, addresses, address, id]);

  const predHash = useMemo(() => predicatesHash(calls), [calls]);

  const order: Order = useMemo(() => ({
    maker: maker as `0x${string}`,
    sell: { aType: 1, token: addresses.MockERC1155, tokenId: BigInt(id),   amount: BigInt(amount) },
    buy:  { aType: 0, token: addresses.MockERC20B,  tokenId: 0n,           amount: BigInt(Math.floor(Number(price)))*10n**18n },
    expiry: expireTs,
    salt: `0x${crypto.getRandomValues(new Uint8Array(32)).reduce((s,b)=>s+b.toString(16).padStart(2,'0'),"")}` as any,
    predicatesHash: predHash
  }), [maker, addresses, id, amount, price, expireTs, predHash]);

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
    await wallet.writeContract({
      abi: ERC1155Abi as any,
      address: addresses.MockERC1155,
      functionName: "setApprovalForAll",
      args: [to, true]
    });
    setStatus("Approved 1155 to MiniLimitOrder.");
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
      <h3>ERC-1155 Predicate Order</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label>Maker address <input value={maker} onChange={e=>setMaker(e.target.value)} placeholder="0xMaker..." /></label>
        <label>Token ID <input value={id} onChange={e=>setId(e.target.value)} /></label>
        <label>Amount <input value={amount} onChange={e=>setAmount(e.target.value)} /></label>
        <label>Price (TKB) <input value={price} onChange={e=>setPrice(e.target.value)} /></label>
        <label><input type="checkbox" checked={useTimePred} onChange={e=>setUseTimePred(e.target.checked)} /> Time predicate</label>
        <label><input type="checkbox" checked={requireTakerHolds} onChange={e=>setRequireTakerHolds(e.target.checked)} /> Require taker holds same 1155 id</label>
      </div>
      <p style={{wordBreak:"break-all"}}>Predicates hash: {predHash}</p>
      <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
        <button onClick={approve} style={{ padding: "8px 12px" }}>Approve</button>
        <button onClick={fill} style={{ padding: "8px 12px" }}>Sign & Fill</button>
      </div>
      <p style={{ marginTop: 10 }}>{status}</p>
    </section>
  );
}
