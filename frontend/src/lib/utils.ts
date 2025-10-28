import { Hex, keccak256, toBytes } from "viem";

export type Asset = {
  aType: 0 | 1; 
  token: `0x${string}`;
  tokenId: bigint;
  amount: bigint;
};

export type Order = {
  maker: `0x${string}`;
  sell: Asset;
  buy: Asset;
  expiry: bigint;
  salt: `0x${string}`;
  predicatesHash: `0x${string}`;
};

export type PredicateCall = { target: `0x${string}`; data: Hex };
export function predicatesHash(calls: PredicateCall[]): `0x${string}` {
  const items = calls.map((c) =>
    keccak256(toBytes((`0x${c.target.slice(2)}${c.data.slice(2)}`) as Hex))
  );
  const packed = ("0x" + items.map((it) => it.slice(2)).join("")) as `0x${string}`;
  return keccak256(packed as Hex) as `0x${string}`;
}
