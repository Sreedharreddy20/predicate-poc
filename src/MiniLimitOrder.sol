// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

interface IERC20 {
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
}

interface IERC1155 {
    function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes calldata data) external;
    function balanceOf(address account, uint256 id) external view returns (uint256);
}

interface IERC165 {
    function supportsInterface(bytes4 interfaceId) external view returns (bool);
}

interface IERC1155Receiver is IERC165 {
    function onERC1155Received(address operator, address from, uint256 id, uint256 value, bytes calldata data) external returns (bytes4);
    function onERC1155BatchReceived(address operator, address from, uint256[] calldata ids, uint256[] calldata values, bytes calldata data) external returns (bytes4);
}

contract MiniLimitOrder {
    enum AssetType { ERC20, ERC1155 }

    struct Asset {
        AssetType aType;
        address token;
        uint256 tokenId; 
        uint256 amount;  
    }

    struct Order {
        address maker;
        Asset sell; 
        Asset buy;  
        uint256 expiry;    
        bytes32 salt;      
        bytes32 predicatesHash; 
    }

    
    bytes32 public constant ORDER_TYPEHASH = keccak256(
        "Order(address maker,(uint8 aType,address token,uint256 tokenId,uint256 amount) sell,(uint8 aType,address token,uint256 tokenId,uint256 amount) buy,uint256 expiry,bytes32 salt,bytes32 predicatesHash)"
    );
    bytes32 public constant ASSET_TYPEHASH = keccak256(
        "Asset(uint8 aType,address token,uint256 tokenId,uint256 amount)"
    );

    bytes32 public immutable DOMAIN_SEPARATOR;

    mapping(bytes32 => bool) public filledOrCancelled;

    event Filled(bytes32 orderHash, address indexed maker, address indexed taker);
    event Cancelled(bytes32 orderHash, address indexed maker);

    constructor() {
        uint256 chainId;
        assembly { chainId := chainid() }
        DOMAIN_SEPARATOR = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256(bytes("MiniLimitOrder")),
            keccak256(bytes("1")),
            chainId,
            address(this)
        ));
    }

    function hashAsset(Asset memory a) internal pure returns (bytes32) {
        return keccak256(abi.encode(
            ASSET_TYPEHASH,
            a.aType,
            a.token,
            a.tokenId,
            a.amount
        ));
    }

    function hashOrder(Order memory o) public pure returns (bytes32) {
        return keccak256(abi.encode(
            ORDER_TYPEHASH,
            o.maker,
            hashAsset(o.sell),
            hashAsset(o.buy),
            o.expiry,
            o.salt,
            o.predicatesHash
        ));
    }

    function _toTypedDataHash(bytes32 structHash) internal view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
    }

    function cancel(Order calldata o) external {
        require(msg.sender == o.maker, "only maker");
        bytes32 orderHash = hashOrder(o);
        filledOrCancelled[orderHash] = true;
        emit Cancelled(orderHash, msg.sender);
    }

    function fill(
        Order calldata o,
        address taker,
        address[] calldata predTargets,
        bytes[] calldata predData,
        uint8 v, bytes32 r, bytes32 s
    ) external {
        require(taker == msg.sender, "taker must be msg.sender");
        require(predTargets.length == predData.length, "pred len mismatch");

        
        if (o.expiry != 0) {
            require(block.timestamp <= o.expiry, "expired");
        }

        
        bytes32 ph = keccak256(_packPredicateList(predTargets, predData));
        require(ph == o.predicatesHash, "predicates changed");

        
        bytes32 digest = _toTypedDataHash(hashOrder(o));
        address signer = ecrecover(digest, v, r, s);
        require(signer == o.maker, "bad sig");

        bytes32 orderHash = hashOrder(o);
        require(!filledOrCancelled[orderHash], "already filled/cancelled");

        for (uint256 i = 0; i < predTargets.length; i++) {
            (bool ok, bytes memory ret) = predTargets[i].staticcall(predData[i]);
            require(ok && ret.length >= 32, "predicate revert");
            bool passed = abi.decode(ret, (bool));
            require(passed, "predicate false");
        }

        filledOrCancelled[orderHash] = true;

        
        _settle(o, taker);

        emit Filled(orderHash, o.maker, taker);
    }

    function _settle(Order calldata o, address taker) internal {
        
        if (o.sell.aType == AssetType.ERC20) {
            require(IERC20(o.sell.token).transferFrom(o.maker, taker, o.sell.amount), "maker erc20 xfer");
        } else {
            IERC1155(o.sell.token).safeTransferFrom(o.maker, taker, o.sell.tokenId, o.sell.amount, "");
        }
        // taker pays -> maker
        if (o.buy.aType == AssetType.ERC20) {
            require(IERC20(o.buy.token).transferFrom(taker, o.maker, o.buy.amount), "taker erc20 xfer");
        } else {
            IERC1155(o.buy.token).safeTransferFrom(taker, o.maker, o.buy.tokenId, o.buy.amount, "");
        }
    }

    function _packPredicateList(address[] calldata targets, bytes[] calldata data) internal pure returns (bytes memory out) {
        bytes32[] memory items = new bytes32[](targets.length);
        for (uint256 i = 0; i < targets.length; i++) {
            items[i] = keccak256(abi.encodePacked(targets[i], data[i]));
        }
        return abi.encodePacked(items);
    }

    
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == type(IERC1155Receiver).interfaceId;
    }
    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        return IERC1155Receiver.onERC1155Received.selector;
    }
    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external pure returns (bytes4) {
        return IERC1155Receiver.onERC1155BatchReceived.selector;
    }
}
