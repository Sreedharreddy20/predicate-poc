// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;
contract TimePred {
    function isBefore(uint256 ts) external view returns (bool) {
        return block.timestamp < ts;
    }
    function isBetween(uint256 startTs, uint256 endTs) external view returns (bool) {
        uint256 t = block.timestamp;
        return t >= startTs && t <= endTs;
    }
}
