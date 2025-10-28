// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import "forge-std/Script.sol";
import "forge-std/console2.sol";


import "../src/MiniLimitOrder.sol";
import "../src/predicates/TimePred.sol";
import "../src/predicates/AllowlistPred.sol";
import "../src/predicates/StatePred.sol";
import "../src/predicates/PricePred.sol";
import "../src/tokens/MockERC20.sol";
import "../src/tokens/MockERC1155.sol";





contract DeployAll is Script {
    function run() external {
        uint256 pk = vm.envUint("DEPLOYER_PK");
        vm.startBroadcast(pk);

        MiniLimitOrder lop = new MiniLimitOrder();
        TimePred timePred = new TimePred();
        
        AllowlistPred allowPred = new AllowlistPred(bytes32(0));
        StatePred statePred = new StatePred();
        PriceOracle oracle = new PriceOracle();
        PricePred pricePred = new PricePred();

        MockERC20 tokenA = new MockERC20("Demo Token A", "TKA", 0);
        MockERC20 tokenB = new MockERC20("Demo Token B", "TKB", 0);
    
        tokenA.mint(vm.addr(pk), 1_000_000 ether);
        tokenB.mint(vm.addr(pk), 1_000_000 ether);

        MockERC1155 nft = new MockERC1155();
        
        nft.mint(vm.addr(pk), 1, 100);
        nft.mint(vm.addr(pk), 42, 50);

        
        oracle.setPrice(3000 ether);

        vm.stopBroadcast();

        
        string memory json = string.concat(
            "{",
                "\"MiniLimitOrder\": \"", vm.toString(address(lop)), "\",",
                "\"TimePred\": \"", vm.toString(address(timePred)), "\",",
                "\"AllowlistPred\": \"", vm.toString(address(allowPred)), "\",",
                "\"StatePred\": \"", vm.toString(address(statePred)), "\",",
                "\"PriceOracle\": \"", vm.toString(address(oracle)), "\",",
                "\"PricePred\": \"", vm.toString(address(pricePred)), "\",",
                "\"MockERC20A\": \"", vm.toString(address(tokenA)), "\",",
                "\"MockERC20B\": \"", vm.toString(address(tokenB)), "\",",
                "\"MockERC1155\": \"", vm.toString(address(nft)), "\"",
            "}"
        );
        string memory path = string.concat(vm.projectRoot(), "/addresses.local.json");
        vm.writeFile(path, json);
        
    }
}
