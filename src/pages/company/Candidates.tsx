import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PieChart, Loader2, Users, Trash2, Trophy, Award } from "lucide-react";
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
        .order('vote_count', { ascending: false });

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
          image_url: `https://api.dicebear.com/7.x/initials/svg?seed=${newCandidate.name}&backgroundColor=4A6CFF`,
          vote_count: 0
        });

      if (error) throw error;

      toast.success("Candidate added successfully!");
      setNewCandidate({ name: "", description: "", email: "" });
      fetchCandidates();
    } catch (error: any) {
      console.error('Error registering candidate:', error);
      toast.error(error.message || "Failed to add candidate");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (candidateId: string) => {
    try {
      const { error } = await supabase
        .from('candidates')
        .delete()
        .eq('id', candidateId);

      if (error) throw error;

      toast.success("Candidate removed!");
      fetchCandidates();
    } catch (error: any) {
      console.error('Error deleting candidate:', error);
      toast.error(error.message || "Failed to remove candidate");
    }
  };

  const totalVotes = candidates.reduce((sum, c) => sum + (c.vote_count || 0), 0);
  const leadingCandidate = candidates[0];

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
          
          <main className="flex-1 p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-serif font-bold">Candidates</h1>
                <p className="text-muted-foreground mt-1">Manage election candidates</p>
              </div>
              
              <div className="flex flex-wrap gap-3">
                <Card className="card-elevated border-border/50 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">{candidates.length} Candidates</span>
                  </div>
                </Card>
                <Card className="card-elevated border-border/50 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <PieChart className="h-4 w-4 text-chart-3" />
                    <span className="text-sm font-medium">{totalVotes} Total Votes</span>
                  </div>
                </Card>
              </div>
            </div>

            {/* Leading Candidate Banner */}
            {leadingCandidate && leadingCandidate.vote_count > 0 && (
              <Card className="card-elevated border-primary/30 bg-primary/5">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-primary/10">
                      <Trophy className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">Current Leader</p>
                      <p className="text-xl font-bold">{leadingCandidate.name}</p>
                    </div>
                    <Badge className="bg-primary/20 text-primary border-primary/30 text-lg px-4 py-1">
                      {leadingCandidate.vote_count} votes
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            )}
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Candidate Cards */}
              <div className="lg:col-span-2">
                <Card className="card-elevated border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">All Candidates</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {candidates.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {candidates.map((candidate, index) => (
                          <div 
                            key={candidate.id} 
                            className="p-4 bg-secondary/30 rounded-lg border border-border/30 space-y-3"
                          >
                            <div className="flex items-start gap-3">
                              <div className="relative">
                                <img 
                                  src={candidate.image_url} 
                                  alt={candidate.name}
                                  className="w-14 h-14 rounded-xl object-cover"
                                />
                                {index === 0 && candidate.vote_count > 0 && (
                                  <div className="absolute -top-1 -right-1 p-1 bg-primary rounded-full">
                                    <Award className="h-3 w-3 text-primary-foreground" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold truncate">{candidate.name}</h3>
                                <p className="text-xs text-muted-foreground truncate">{candidate.email}</p>
                              </div>
                              <Button 
                                size="sm" 
                                variant="ghost"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleDelete(candidate.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                            
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {candidate.description}
                            </p>
                            
                            <div className="flex items-center justify-between pt-2 border-t border-border/30">
                              <div className="flex items-center gap-2 text-sm">
                                <PieChart className="h-4 w-4 text-primary" />
                                <span className="font-medium">{candidate.vote_count} votes</span>
                              </div>
                              {totalVotes > 0 && (
                                <Badge variant="secondary" className="text-xs">
                                  {Math.round((candidate.vote_count / totalVotes) * 100)}%
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                        <p>No candidates added yet</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
              
              {/* Add Candidate Form */}
              <Card className="card-elevated border-border/50 h-fit sticky top-6">
                <CardContent className="p-6">
                  <h2 className="text-xl font-serif font-bold mb-4">Add Candidate</h2>
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        value={newCandidate.name}
                        onChange={(e) => setNewCandidate({ ...newCandidate, name: e.target.value })}
                        placeholder="John Doe"
                        required
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="description">Bio / Description</Label>
                      <Textarea
                        id="description"
                        value={newCandidate.description}
                        onChange={(e) => setNewCandidate({ ...newCandidate, description: e.target.value })}
                        placeholder="A brief description..."
                        rows={3}
                        required
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={newCandidate.email}
                        onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
                        placeholder="candidate@example.com"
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
                          Adding...
                        </>
                      ) : (
                        'Add Candidate'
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
