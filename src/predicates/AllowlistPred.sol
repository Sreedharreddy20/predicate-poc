// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;
library MerkleProof {
    function verify(bytes32[] memory proof, bytes32 root, bytes32 leaf) internal pure returns (bool) {
        bytes32 computedHash = leaf;
        for (uint256 i = 0; i < proof.length; i++) {
            bytes32 proofElement = proof[i];
            if (computedHash <= proofElement) {
                computedHash = keccak256(abi.encodePacked(computedHash, proofElement));
            } else {
                computedHash = keccak256(abi.encodePacked(proofElement, computedHash));
            }
        }
        return computedHash == root;
    }
}
contract AllowlistPred {
    bytes32 public immutable merkleRoot;
    constructor(bytes32 root){ merkleRoot = root; }
    function takerAllowed(address taker, bytes32[] calldata proof) external view returns (bool){
        return MerkleProof.verify(proof, merkleRoot, keccak256(abi.encode(taker)));
    }
}
