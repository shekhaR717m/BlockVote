import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PieChart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Candidate {
  id: string;
  name: string;
  description: string;
  image_url: string;
  vote_count: number;
  email: string;
}

export default function Candidates() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [newCandidate, setNewCandidate] = useState({
    name: "",
    description: "",
    email: "",
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [electionId, setElectionId] = useState<string>("");
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    
    fetchCandidates();
  }, [user, navigate]);

  const fetchCandidates = async () => {
    try {
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!company) return;

      const { data: election } = await supabase
        .from('elections')
        .select('id')
        .eq('company_id', company.id)
        .eq('status', 'active')
        .single();

      if (!election) {
        navigate("/company/create-election");
        return;
      }

      setElectionId(election.id);

      const { data: candidatesData, error } = await supabase
        .from('candidates')
        .select('*')
        .eq('election_id', election.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setCandidates(candidatesData || []);
    } catch (error: any) {
      console.error('Error fetching candidates:', error);
      toast.error("Failed to load candidates");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const { error } = await supabase
        .from('candidates')
        .insert({
          election_id: electionId,
          name: newCandidate.name,
          description: newCandidate.description,
          email: newCandidate.email,
          image_url: `https://images.unsplash.com/photo-${Math.random() > 0.5 ? '1507003211169-0a1dd7228f2d' : '1560250097-0b93528c311a'}?w=400&h=400&fit=crop`,
          vote_count: 0
        });

      if (error) throw error;

      toast.success("Candidate registered successfully!");
      setNewCandidate({ name: "", description: "", email: "" });
      fetchCandidates();
    } catch (error: any) {
      console.error('Error registering candidate:', error);
      toast.error(error.message || "Failed to register candidate");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen blockchain-bg flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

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
                {candidates.length > 0 ? (
                  candidates.map((candidate) => (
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
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="col-span-2 text-center py-12 text-muted-foreground">
                    No candidates added yet. Add your first candidate!
                  </div>
                )}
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
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-primary hover:bg-primary/90"
                      disabled={submitting}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Registering...
                        </>
                      ) : (
                        'Register'
                      )}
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
