import { useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface Voter {
  id: string;
  email: string;
}

const initialVoters: Voter[] = [
  { id: "1", email: "voter1@example.com" },
  { id: "2", email: "voter2@example.com" },
  { id: "3", email: "voter3@example.com" },
  { id: "4", email: "voter4@example.com" },
];

export default function Voters() {
  const [voters, setVoters] = useState<Voter[]>(initialVoters);
  const [newVoterEmail, setNewVoterEmail] = useState("");

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const voter: Voter = {
      id: Date.now().toString(),
      email: newVoterEmail
    };
    setVoters([...voters, voter]);
    setNewVoterEmail("");
    toast.success("Voter registered successfully!");
  };

  const handleDelete = (id: string) => {
    setVoters(voters.filter(v => v.id !== id));
    toast.success("Voter removed successfully!");
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full blockchain-bg">
        <CompanySidebar />
        
        <div className="flex-1 flex flex-col">
          <CompanyTopbar />
          
          <main className="flex-1 p-6">
            <h1 className="text-3xl font-serif font-bold mb-6">Voter List</h1>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Voter Cards */}
              <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                {voters.map((voter) => (
                  <Card key={voter.id} className="card-elevated border-border/50">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium truncate flex-1">{voter.email}</p>
                        <div className="flex gap-2 ml-4">
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="border-success text-success hover:bg-success/10"
                            onClick={() => toast.info("Edit functionality")}
                          >
                            Edit
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="border-destructive text-destructive hover:bg-destructive/10"
                            onClick={() => handleDelete(voter.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {/* Register Voter Form */}
              <Card className="card-elevated border-border/50 h-fit sticky top-6">
                <CardContent className="p-6">
                  <h2 className="text-xl font-serif font-bold mb-4">Register Voter</h2>
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="voterEmail">Email</Label>
                      <Input
                        id="voterEmail"
                        type="email"
                        value={newVoterEmail}
                        onChange={(e) => setNewVoterEmail(e.target.value)}
                        placeholder="voter@example.com"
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
