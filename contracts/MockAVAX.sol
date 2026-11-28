// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockAVAX
 * @notice Optional wrapped ERC-20 test helper for deterministic unit/integration tests.
 */
contract MockAVAX is ERC20 {
    constructor() ERC20("Mock Wrapped AVAX", "mWAVAX") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external {
        _burn(from, amount);
    }
}
