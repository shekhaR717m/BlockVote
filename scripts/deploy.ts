import { ethers } from "hardhat";

async function main() {
  console.log("Deploying Voting contract...");

  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");

  // Deploy the Voting contract
  const electionName = process.env.ELECTION_NAME || "Test Election";
  const Voting = await ethers.getContractFactory("Voting");
  const voting = await Voting.deploy(electionName);

  await voting.waitForDeployment();
  const address = await voting.getAddress();

  console.log("Voting contract deployed to:", address);
  console.log("Election name:", electionName);

  // Verify on Etherscan (optional)
  console.log("\nTo verify on Etherscan, run:");
  console.log(`npx hardhat verify --network sepolia ${address} "${electionName}"`);

  // Save deployment info
  console.log("\n=== Deployment Summary ===");
  console.log("Contract Address:", address);
  console.log("Network:", (await ethers.provider.getNetwork()).name);
  console.log("Block Number:", await ethers.provider.getBlockNumber());
  console.log("Transaction Hash:", voting.deploymentTransaction()?.hash);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
