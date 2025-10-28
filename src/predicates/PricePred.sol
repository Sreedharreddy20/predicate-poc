// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;
contract PriceOracle {
    int256 private _price; 
    event PriceSet(int256 price);
    function setPrice(int256 p) external { _price = p; emit PriceSet(p); }
    function latestPrice() external view returns (int256) { return _price; }
}

contract PricePred {
    function isPriceGte(address oracle, uint256 threshold) external view returns (bool) {
        int256 p = PriceOracle(oracle).latestPrice();
        if (p <= 0) return false;
        return uint256(p) >= threshold;
    }
}
