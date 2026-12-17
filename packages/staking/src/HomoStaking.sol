// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @notice Optional HOMO staking. The staker is the only party who can take their tokens back.
/// @dev One deployment per chain. Pass that chain's HOMO token to the constructor.
///      Ethereum: 0x98D5C98c4BE04aD321C82Ab2adaA7dcd33E5168b
///      Base:     0xb09c1F3bCDc8383f0b4E347346A2157Acd74d411
///      This repository does not deploy or broadcast the contract.
contract HomoStaking {
    IERC20 public immutable stakingToken;
    mapping(address => uint256) private _staked;
    uint256 public totalStaked;

    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error InsufficientStake();
    error TransferFailed();

    constructor(address token) {
        if (token == address(0)) revert ZeroAddress();
        stakingToken = IERC20(token);
    }

    function stake(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        _pull(msg.sender, amount);
        _staked[msg.sender] += amount;
        totalStaked += amount;
        emit Staked(msg.sender, amount);
    }

    function unstake(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        uint256 balance = _staked[msg.sender];
        if (balance < amount) revert InsufficientStake();
        _staked[msg.sender] = balance - amount;
        totalStaked -= amount;
        _push(msg.sender, amount);
        emit Unstaked(msg.sender, amount);
    }

    function stakedBalance(address user) external view returns (uint256) {
        return _staked[user];
    }

    function _pull(address from, uint256 amount) private {
        if (!stakingToken.transferFrom(from, address(this), amount)) revert TransferFailed();
    }

    function _push(address to, uint256 amount) private {
        if (!stakingToken.transfer(to, amount)) revert TransferFailed();
    }
}
