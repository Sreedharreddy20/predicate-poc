// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;
interface IERC20View { function balanceOf(address) external view returns (uint256); function allowance(address,address) external view returns (uint256); }
interface IERC1155View { function balanceOf(address,uint256) external view returns (uint256); }
contract StatePred {
    function hasErc20Balance(address token, address who, uint256 minBal) external view returns (bool) {
        return IERC20View(token).balanceOf(who) >= minBal;
    }
    function hasErc20Allowance(address token, address owner, address spender, uint256 minAllow) external view returns (bool) {
        return IERC20View(token).allowance(owner, spender) >= minAllow;
    }
    function has1155Balance(address token, address who, uint256 id, uint256 minBal) external view returns (bool) {
        return IERC1155View(token).balanceOf(who, id) >= minBal;
    }
}
