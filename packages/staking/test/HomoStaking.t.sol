// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "../src/HomoStaking.sol";
import "./MockERC20.sol";

interface Vm {
    function prank(address) external;
    function expectRevert() external;
}

contract HomoStakingTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    MockERC20 token;
    HomoStaking staking;
    address alice = address(0xA11CE);
    address bob = address(0xB0B);

    function setUp() public {
        token = new MockERC20();
        staking = new HomoStaking(address(token));
        token.mint(alice, 1_000 ether);
        token.mint(bob, 100 ether);
    }

    function test_constructorStoresToken() public view {
        require(address(staking.stakingToken()) == address(token), "token");
    }

    function test_constructorRejectsZero() public {
        vm.expectRevert();
        new HomoStaking(address(0));
    }

    function test_stakeAndUnstake() public {
        vm.prank(alice);
        token.approve(address(staking), 250 ether);
        vm.prank(alice);
        staking.stake(250 ether);
        require(staking.stakedBalance(alice) == 250 ether, "staked");
        require(staking.totalStaked() == 250 ether, "total");
        require(token.balanceOf(address(staking)) == 250 ether, "held");

        vm.prank(alice);
        staking.unstake(100 ether);
        require(staking.stakedBalance(alice) == 150 ether, "left");
        require(token.balanceOf(alice) == 850 ether, "returned");
    }

    function test_cannotUnstakeAnotherUsersTokens() public {
        vm.prank(alice);
        token.approve(address(staking), 40 ether);
        vm.prank(alice);
        staking.stake(40 ether);

        vm.prank(bob);
        token.approve(address(staking), 10 ether);
        vm.prank(bob);
        staking.stake(10 ether);

        vm.expectRevert();
        vm.prank(bob);
        staking.unstake(40 ether);
        require(staking.stakedBalance(alice) == 40 ether, "alice intact");
    }

    function test_cannotUnstakeMoreThanStaked() public {
        vm.prank(alice);
        token.approve(address(staking), 5 ether);
        vm.prank(alice);
        staking.stake(5 ether);
        vm.expectRevert();
        vm.prank(alice);
        staking.unstake(6 ether);
    }
}
