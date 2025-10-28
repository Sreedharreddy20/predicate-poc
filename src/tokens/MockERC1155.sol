// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

// Renamed to avoid clashing with MiniLimitOrder's IERC1155Receiver
interface IMock1155Receiver {
    function onERC1155Received(address operator,address from,uint256 id,uint256 value,bytes calldata data) external returns (bytes4);
    function onERC1155BatchReceived(address operator,address from,uint256[] calldata ids,uint256[] calldata values,bytes calldata data) external returns (bytes4);
}

contract MockERC1155 {
    mapping(uint256=>mapping(address=>uint256)) public balanceOf;
    mapping(address=>mapping(address=>bool)) public isApprovedForAll;

    event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value);
    event ApprovalForAll(address indexed account, address indexed operator, bool approved);

    function setApprovalForAll(address operator, bool approved) external {
        isApprovedForAll[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function mint(address to, uint256 id, uint256 amount) external {
        balanceOf[id][to] += amount;
        emit TransferSingle(msg.sender, address(0), to, id, amount);
    }

    function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes calldata data) external {
        require(from == msg.sender || isApprovedForAll[from][msg.sender], "not approved");
        uint256 bal = balanceOf[id][from];
        require(bal >= amount, "bal");
        balanceOf[id][from] = bal - amount;
        balanceOf[id][to] += amount;
        emit TransferSingle(msg.sender, from, to, id, amount);

        if (to.code.length > 0) {
            // call the receiver on the destination
            bytes4 retval = IMock1155Receiver(to).onERC1155Received(msg.sender, from, id, amount, data);
            require(retval == IMock1155Receiver.onERC1155Received.selector, "receiver");
        }
    }
}
