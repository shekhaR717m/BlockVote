import { useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PieChart, Upload } from "lucide-react";
import { toast } from "sonner";

interface Candidate {
  id: string;
  name: string;
  description: string;
  image: string;
  votes: number;
  email: string;
}

const initialCandidates: Candidate[] = [
  {
    id: "1",
    name: "ABC",
    description: "Please make me the winner!",
    image: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=400&fit=crop",
    votes: 2,
    email: "abc@example.com"
  },
  {
    id: "2",
    name: "BCD",
    description: "I am the winner!",
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop",
    votes: 1,
    email: "bcd@example.com"
  },
];

export default function Candidates() {
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [newCandidate, setNewCandidate] = useState({
    name: "",
    description: "",
    email: "",
    image: ""
  });

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate: Candidate = {
      id: Date.now().toString(),
      ...newCandidate,
      votes: 0,
      image: newCandidate.image || "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop"
    };
    setCandidates([...candidates, candidate]);
    setNewCandidate({ name: "", description: "", email: "", image: "" });
    toast.success("Candidate registered successfully!");
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full blockchain-bg">
        <CompanySidebar />
        
        <div className="flex-1 flex flex-col">
          <CompanyTopbar />
          
          <main className="flex-1 p-6">
            <h1 className="text-3xl font-serif font-bold mb-6">Candidate List</h1>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Candidate Cards */}
              <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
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
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {/* Add Candidate Form */}
              <Card className="card-elevated border-border/50 h-fit sticky top-6">
                <CardContent className="p-6">
                  <h2 className="text-xl font-serif font-bold mb-4">Add Candidate</h2>
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        value={newCandidate.name}
                        onChange={(e) => setNewCandidate({ ...newCandidate, name: e.target.value })}
                        required
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="image">Upload Image</Label>
                      <Button 
                        type="button" 
                        variant="outline" 
                        className="w-full"
                        onClick={() => toast.info("Image upload would connect to storage")}
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        Choose File
                      </Button>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={newCandidate.description}
                        onChange={(e) => setNewCandidate({ ...newCandidate, description: e.target.value })}
                        rows={3}
                        required
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="email">Email ID</Label>
                      <Input
                        id="email"
                        type="email"
                        value={newCandidate.email}
                        onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
                        required
                      />
                    </div>
                    
                    <Button type="submit" className="w-full bg-primary hover:bg-primary/90">
                      Register
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
