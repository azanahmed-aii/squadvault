// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ISquadVaultTypes} from "./interfaces/ISquadVaultTypes.sol";

/**
 * @title GroupVaultStorage
 * @notice Unified storage state wrapper for SquadVault and its linked delegatecall libraries.
 */
abstract contract GroupVaultStorage is ISquadVaultTypes {
    VaultState internal _state;
}
