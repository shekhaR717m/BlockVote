import { ethers } from 'ethers';

// Voting contract ABI (complete for all functions)
const VOTING_CONTRACT_ABI = [
  "function vote(uint256 candidateId) external",
  "function hasVoted(address voter) external view returns (bool)",
  "function getCandidateVotes(uint256 candidateId) external view returns (uint256)",
  "function authorizeVoter(address _voter) external",
  "function authorizeVoters(address[] memory _voters) external",
  "function isAuthorizedVoter(address _voter) external view returns (bool)",
  "function addCandidate(string memory _name) external",
  "function endElection() external",
  "function electionActive() external view returns (bool)",
  "event VoteCast(address indexed voter, uint256 indexed candidateId, uint256 timestamp)",
  "event VoterAuthorized(address indexed voter)"
];

export interface MetaMaskError {
  code: number;
  message: string;
}

export async function connectWallet(): Promise<{ address: string; error?: string }> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return { address: '', error: 'MetaMask is not installed. Please install MetaMask to continue.' };
    }

    const accounts = await window.ethereum.request({ 
      method: 'eth_requestAccounts' 
    });

    return { address: accounts[0] };
  } catch (error: any) {
    console.error('Error connecting wallet:', error);
    return { 
      address: '', 
      error: error.message || 'Failed to connect wallet' 
    };
  }
}

export async function getConnectedWallet(): Promise<string | null> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return null;
    }

    const accounts = await window.ethereum.request({ 
      method: 'eth_accounts' 
    });

    return accounts[0] || null;
  } catch (error) {
    console.error('Error getting connected wallet:', error);
    return null;
  }
}

export async function castVote(
  contractAddress: string, 
  candidateId: number
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return { success: false, error: 'MetaMask is not installed' };
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(contractAddress, VOTING_CONTRACT_ABI, signer);

    // Check if user has already voted
    const hasVoted = await contract.hasVoted(await signer.getAddress());
    if (hasVoted) {
      return { success: false, error: 'You have already voted in this election' };
    }

    // Cast vote
    const tx = await contract.vote(candidateId);
    await tx.wait();

    return { success: true, txHash: tx.hash };
  } catch (error: any) {
    console.error('Error casting vote:', error);
    
    let errorMessage = 'Transaction failed';
    if (error.code === 4001) {
      errorMessage = 'Transaction rejected by user';
    } else if (error.message?.includes('already voted')) {
      errorMessage = 'You have already voted in this election';
    } else if (error.message) {
      errorMessage = error.message;
    }

    return { success: false, error: errorMessage };
  }
}

export async function checkVotingStatus(
  contractAddress: string,
  voterAddress: string
): Promise<boolean> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return false;
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    const contract = new ethers.Contract(contractAddress, VOTING_CONTRACT_ABI, provider);
    
    return await contract.hasVoted(voterAddress);
  } catch (error) {
    console.error('Error checking voting status:', error);
    return false;
  }
}

export async function switchToSepoliaNetwork(): Promise<{ success: boolean; error?: string }> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return { success: false, error: 'MetaMask is not installed' };
    }

    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0xaa36a7' }], // Sepolia testnet
    });

    return { success: true };
  } catch (error: any) {
    if (error.code === 4902) {
      // Chain not added, add it
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: '0xaa36a7',
            chainName: 'Sepolia Testnet',
            nativeCurrency: {
              name: 'Sepolia ETH',
              symbol: 'SEP',
              decimals: 18
            },
            rpcUrls: ['https://sepolia.infura.io/v3/'],
            blockExplorerUrls: ['https://sepolia.etherscan.io/']
          }]
        });
        return { success: true };
      } catch (addError: any) {
        return { success: false, error: 'Failed to add Sepolia network' };
      }
    }
    
    return { success: false, error: error.message || 'Failed to switch network' };
  }
}

export async function authorizeVoterOnChain(
  contractAddress: string,
  voterAddress: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return { success: false, error: 'MetaMask is not installed' };
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(contractAddress, VOTING_CONTRACT_ABI, signer);

    const tx = await contract.authorizeVoter(voterAddress);
    await tx.wait();

    return { success: true, txHash: tx.hash };
  } catch (error: any) {
    console.error('Error authorizing voter:', error);
    return { success: false, error: error.message || 'Failed to authorize voter' };
  }
}

export async function authorizeMultipleVoters(
  contractAddress: string,
  voterAddresses: string[]
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return { success: false, error: 'MetaMask is not installed' };
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(contractAddress, VOTING_CONTRACT_ABI, signer);

    const tx = await contract.authorizeVoters(voterAddresses);
    await tx.wait();

    return { success: true, txHash: tx.hash };
  } catch (error: any) {
    console.error('Error authorizing voters:', error);
    return { success: false, error: error.message || 'Failed to authorize voters' };
  }
}

export async function checkVoterAuthorization(
  contractAddress: string,
  voterAddress: string
): Promise<boolean> {
  try {
    if (typeof window.ethereum === 'undefined') {
      return false;
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    const contract = new ethers.Contract(contractAddress, VOTING_CONTRACT_ABI, provider);
    
    return await contract.isAuthorizedVoter(voterAddress);
  } catch (error) {
    console.error('Error checking voter authorization:', error);
    return false;
  }
}

// TypeScript declarations for window.ethereum
declare global {
  interface Window {
    ethereum?: any;
  }
}
