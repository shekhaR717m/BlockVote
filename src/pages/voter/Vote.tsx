import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PieChart, LogOut, Loader2, Wallet, Shield, CheckCircle, Vote as VoteIcon } from "lucide-react";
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
  const [electionTitle, setElectionTitle] = useState<string>("");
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
        .select('id, election_id, has_voted, wallet_address')
        .eq('user_id', user!.id)
        .maybeSingle();

      if (!voterData) {
        toast.error("You are not registered for any election");
        return;
      }

      setVoterId(voterData.id);
      setElectionId(voterData.election_id);
      setHasVoted(voterData.has_voted || false);
      if (voterData.wallet_address) {
        setWalletAddress(voterData.wallet_address);
      }

      const { data: electionData } = await supabase
        .from('elections')
        .select('title')
        .eq('id', voterData.election_id)
        .single();

      if (electionData) {
        setElectionTitle(electionData.title);
      }

      const { data: candidatesData } = await supabase
        .from('candidates')
        .select('*')
        .eq('election_id', voterData.election_id)
        .order('vote_count', { ascending: false });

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

    const { address, error } = await connectWallet();
    if (error) {
      toast.error(error);
      return;
    }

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
      const candidateIndex = candidates.findIndex(c => c.id === selectedCandidate.id);
      
      const { success, txHash, error } = await castVote(contractAddress, candidateIndex);
      
      if (!success) {
        toast.error(error || "Blockchain transaction failed");
        setVoting(false);
        return;
      }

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

  if (loading) {
    return (
      <div className="min-h-screen blockchain-bg flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const totalVotes = candidates.reduce((sum, c) => sum + (c.vote_count || 0), 0);

  return (
    <div className="min-h-screen blockchain-bg network-pattern">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-serif font-bold text-primary">BlockVotes</h1>
            <p className="text-xs text-muted-foreground">{electionTitle}</p>
          </div>
          <div className="flex items-center gap-4">
            {walletAddress && (
              <Badge variant="secondary" className="gap-2">
                <Wallet className="h-3 w-3" />
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </Badge>
            )}
            <span className="text-sm text-muted-foreground hidden sm:inline">
              {user?.email}
            </span>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleSignOut}
              className="gap-2"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Status Banner */}
        {hasVoted && (
          <Card className="mb-8 card-elevated border-success/30 bg-success/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-success/10">
                  <CheckCircle className="h-6 w-6 text-success" />
                </div>
                <div>
                  <p className="font-semibold text-success">Vote Submitted Successfully!</p>
                  <p className="text-sm text-muted-foreground">
                    Your vote has been recorded on the blockchain
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-3xl font-serif font-bold">Cast Your Vote</h2>
            <Badge variant="secondary" className="gap-1">
              <Shield className="h-3 w-3" />
              Blockchain Secured
            </Badge>
          </div>
          <p className="text-muted-foreground">Select a candidate and confirm with MetaMask</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {candidates.map((candidate, index) => (
            <Card 
              key={candidate.id} 
              className={`card-elevated border-border/50 overflow-hidden transition-all duration-300 hover:border-primary/50 ${
                index === 0 && candidate.vote_count > 0 ? 'ring-2 ring-primary/30' : ''
              }`}
            >
              <div className="aspect-square relative bg-secondary/30">
                <img 
                  src={candidate.image_url} 
                  alt={candidate.name}
                  className="w-full h-full object-cover"
                />
                {index === 0 && candidate.vote_count > 0 && (
                  <Badge className="absolute top-3 right-3 bg-primary">
                    Leading
                  </Badge>
                )}
              </div>
              <CardContent className="p-4 space-y-3">
                <h3 className="text-xl font-semibold">{candidate.name}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{candidate.description}</p>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <PieChart className="h-4 w-4 text-primary" />
                    <span>{candidate.vote_count} votes</span>
                    {totalVotes > 0 && (
                      <span className="text-xs">
                        ({Math.round((candidate.vote_count / totalVotes) * 100)}%)
                      </span>
                    )}
                  </div>
                  <Button 
                    onClick={() => handleVote(candidate)}
                    disabled={hasVoted}
                    className="gap-2 bg-primary hover:bg-primary/90"
                  >
                    <VoteIcon className="h-4 w-4" />
                    {hasVoted ? "Voted" : "Vote"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {candidates.length === 0 && (
          <Card className="card-elevated border-border/50">
            <CardContent className="p-12 text-center">
              <VoteIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground">No candidates available for this election</p>
            </CardContent>
          </Card>
        )}
      </main>

      {/* MetaMask Dialog */}
      <Dialog open={showMetaMask} onOpenChange={setShowMetaMask}>
        <DialogContent className="card-elevated border-border/50 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-serif flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Confirm Your Vote
            </DialogTitle>
            <DialogDescription>
              This action will be recorded on the Sepolia blockchain
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-4 bg-secondary/50 rounded-lg space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Action</span>
                <span className="font-medium">Cast Vote</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Candidate</span>
                <span className="font-medium">{selectedCandidate?.name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Your Wallet</span>
                <span className="font-medium font-mono text-xs">
                  {walletAddress.slice(0, 10)}...{walletAddress.slice(-8)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Network</span>
                <span className="font-medium">Sepolia Testnet</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Est. Gas Fee</span>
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
                Cancel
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
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Confirm Vote
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
