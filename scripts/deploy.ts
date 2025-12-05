import hre from "hardhat";
import { Wallet, JsonRpcProvider, formatEther, ContractFactory } from "ethers";

async function main() {
  console.log("Deploying Voting contract...");

  const rpcUrl = process.env.SEPOLIA_RPC_URL || "https://sepolia.infura.io/v3/YOUR-PROJECT-ID";
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("PRIVATE_KEY environment variable is required for deployment");
  }

  const provider = new JsonRpcProvider(rpcUrl);
  const wallet = new Wallet(privateKey, provider);

  console.log("Deploying with account:", wallet.address);

  const balance = await provider.getBalance(wallet.address);
  console.log("Account balance:", formatEther(balance), "ETH");

  // Deploy the Voting contract using artifact + ethers ContractFactory
  const electionName = process.env.ELECTION_NAME || "Test Election";
  const artifact = await hre.artifacts.readArtifact("Voting");
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet);

  console.log("Sending deployment transaction...");
  const contract = await factory.deploy(electionName);

  // `deploy` in ethers v6 resolves after the transaction is submitted; wait for one confirmation
  if (contract.deploymentTransaction) {
    const tx = contract.deploymentTransaction();
    if (tx && tx.wait) await tx.wait();
  }

  const address = contract.target || (contract as any).address;

  console.log("Voting contract deployed to:", address);
  console.log("Election name:", electionName);

  console.log("\nTo verify on Etherscan, run:");
  console.log(`npx hardhat verify --network sepolia ${address} "${electionName}"`);

  console.log("\n=== Deployment Summary ===");
  console.log("Contract Address:", address);
  console.log("Network:", (await provider.getNetwork()).name);
  console.log("Block Number:", await provider.getBlockNumber());
  console.log("Transaction Hash:", contract.deploymentTransaction?.()?.hash ?? "(unknown)");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
