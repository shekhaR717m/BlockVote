import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PieChart, LogOut, Loader2, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { connectWallet, castVote, switchToSepoliaNetwork } from "@/lib/web3";

interface Candidate {
  id: string;
  name: string;
  description: string;
  image_url: string;
  vote_count: number;
}

export default function Vote() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [showMetaMask, setShowMetaMask] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [voterId, setVoterId] = useState<string>("");
  const [electionId, setElectionId] = useState<string>("");
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/voter/login");
      return;
    }
    
    fetchVotingData();
  }, [user, navigate]);

  const fetchVotingData = async () => {
    try {
      const { data: voterData } = await supabase
        .from('voters')
        .select('id, election_id, has_voted')
        .eq('user_id', user!.id)
        .single();

      if (!voterData) {
        toast.error("You are not registered for any election");
        return;
      }

      setVoterId(voterData.id);
      setElectionId(voterData.election_id);
      setHasVoted(voterData.has_voted);

      const { data: candidatesData } = await supabase
        .from('candidates')
        .select('*')
        .eq('election_id', voterData.election_id);

      setCandidates(candidatesData || []);
    } catch (error: any) {
      console.error('Error:', error);
      toast.error("Failed to load voting data");
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (candidate: Candidate) => {
    if (hasVoted) {
      toast.error("You have already voted!");
      return;
    }

    // Connect wallet
    const { address, error } = await connectWallet();
    if (error) {
      toast.error(error);
      return;
    }

    // Ensure user is on Sepolia network
    const { success, error: networkError } = await switchToSepoliaNetwork();
    if (!success) {
      toast.error(networkError || "Please switch to Sepolia network");
      return;
    }

    setWalletAddress(address);
    setSelectedCandidate(candidate);
    setShowMetaMask(true);
  };

  const handleConfirmVote = async () => {
    if (!selectedCandidate || !walletAddress) return;
    
    setVoting(true);
    const contractAddress = import.meta.env.VITE_VOTING_CONTRACT_ADDRESS;
    
    try {
      // Get candidate index for blockchain (0-based)
      const candidateIndex = candidates.findIndex(c => c.id === selectedCandidate.id);
      
      // Cast vote on blockchain
      const { success, txHash, error } = await castVote(contractAddress, candidateIndex);
      
      if (!success) {
        toast.error(error || "Blockchain transaction failed");
        setVoting(false);
        return;
      }

      // Record vote in database
      await supabase.from('votes').insert({
        election_id: electionId,
        voter_id: voterId,
        candidate_id: selectedCandidate.id,
        wallet_address: walletAddress,
        transaction_hash: txHash,
        verified_on_chain: true
      });

      await supabase.from('voters').update({ 
        has_voted: true, 
        voted_at: new Date().toISOString(),
        wallet_address: walletAddress
      }).eq('id', voterId);

      await supabase.from('candidates').update({ 
        vote_count: selectedCandidate.vote_count + 1 
      }).eq('id', selectedCandidate.id);

      // Record blockchain transaction
      await supabase.from('blockchain_transactions').insert({
        transaction_hash: txHash!,
        from_address: walletAddress,
        to_address: contractAddress,
        transaction_type: 'vote',
        status: 'confirmed',
        related_election_id: electionId
      });

      setHasVoted(true);
      toast.success(`Vote cast for ${selectedCandidate.name}! TX: ${txHash?.slice(0, 10)}...`);
      setShowMetaMask(false);
      fetchVotingData();
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || "Transaction failed");
    } finally {
      setVoting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <div className="min-h-screen blockchain-bg network-pattern">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-serif font-bold text-primary">BlockVotes</h1>
          <div className="flex items-center gap-4">
            {walletAddress && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Wallet className="h-4 w-4" />
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </div>
            )}
            <span className="text-sm text-muted-foreground">
              {user?.email}
            </span>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-serif font-bold mb-2">Cast Your Vote</h2>
          <p className="text-muted-foreground">Select a candidate and confirm with MetaMask</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {candidates.map((candidate) => (
            <Card key={candidate.id} className="card-elevated border-border/50 overflow-hidden">
              <div className="aspect-square relative">
                <img 
                  src={candidate.image_url} 
                  alt={candidate.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <CardContent className="p-4 space-y-3">
                <h3 className="text-xl font-semibold">{candidate.name}</h3>
                <p className="text-sm text-muted-foreground">{candidate.description}</p>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <PieChart className="h-4 w-4" />
                    <span>{candidate.vote_count} votes</span>
                  </div>
                  <Button 
                    onClick={() => handleVote(candidate)}
                    disabled={hasVoted}
                    className="bg-primary hover:bg-primary/90"
                  >
                    {hasVoted ? "Voted" : "Vote!"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>

      {/* MetaMask Dialog */}
      <Dialog open={showMetaMask} onOpenChange={setShowMetaMask}>
        <DialogContent className="card-elevated border-border/50">
          <DialogHeader>
            <DialogTitle className="text-xl font-serif">MetaMask Transaction</DialogTitle>
            <DialogDescription>
              Confirm your vote on the blockchain
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-4 bg-muted/50 rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Contract Interaction</span>
                <span className="font-medium">Vote</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Candidate</span>
                <span className="font-medium">{selectedCandidate?.name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Wallet</span>
                <span className="font-medium text-xs">{walletAddress.slice(0, 10)}...{walletAddress.slice(-8)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Gas Fee</span>
                <span className="font-medium">~0.002 ETH</span>
              </div>
            </div>
            
            <div className="flex gap-3">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowMetaMask(false)}
                disabled={voting}
              >
                Reject
              </Button>
              <Button 
                className="flex-1 bg-primary hover:bg-primary/90"
                onClick={handleConfirmVote}
                disabled={voting}
              >
                {voting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Confirming...
                  </>
                ) : (
                  'Confirm'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
