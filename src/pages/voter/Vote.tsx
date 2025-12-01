import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PieChart, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface Candidate {
  id: string;
  name: string;
  description: string;
  image: string;
  votes: number;
}

const candidates: Candidate[] = [
  {
    id: "1",
    name: "ABC",
    description: "Please make me the winner!",
    image: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=400&fit=crop",
    votes: 2,
  },
  {
    id: "2",
    name: "BCD",
    description: "I am the winner!",
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop",
    votes: 1,
  },
];

export default function Vote() {
  const [showMetaMask, setShowMetaMask] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const navigate = useNavigate();

  const handleVote = (candidate: Candidate) => {
    if (hasVoted) {
      toast.error("You have already voted!");
      return;
    }
    setSelectedCandidate(candidate);
    setShowMetaMask(true);
  };

  const handleConfirmVote = () => {
    // Simulate random transaction error (30% chance)
    if (Math.random() < 0.3) {
      toast.error("Transaction Error: Exception thrown in contract code");
      setShowMetaMask(false);
      return;
    }
    
    setHasVoted(true);
    toast.success(`Vote cast for ${selectedCandidate?.name} successfully!`);
    setShowMetaMask(false);
  };

  const handleSignOut = () => {
    localStorage.removeItem("voter_token");
    navigate("/");
  };

  return (
    <div className="min-h-screen blockchain-bg network-pattern">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-serif font-bold text-primary">BlockVotes</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              {localStorage.getItem("voter_email")}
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
                  src={candidate.image} 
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
                    <span>{candidate.votes} votes</span>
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
                <span className="text-muted-foreground">Gas Fee</span>
                <span className="font-medium">0.002 ETH</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-border">
                <span>Total</span>
                <span>0.002 ETH</span>
              </div>
            </div>
            
            <div className="flex gap-3">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowMetaMask(false)}
              >
                Reject
              </Button>
              <Button 
                className="flex-1 bg-primary hover:bg-primary/90"
                onClick={handleConfirmVote}
              >
                Confirm
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
