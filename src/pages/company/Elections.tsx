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
import { 
  Loader2, Plus, Calendar, Users, Vote, 
  Play, Square, Clock, CheckCircle, Trophy,
  Edit, Trash2
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Election {
  id: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  start_time: string | null;
  end_time: string | null;
  candidateCount: number;
  voterCount: number;
  voteCount: number;
}

export default function Elections() {
  const [elections, setElections] = useState<Election[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newElection, setNewElection] = useState({
    title: "",
    description: "",
    start_time: "",
    end_time: ""
  });
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    fetchElections();
  }, [user, navigate]);

  const fetchElections = async () => {
    try {
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!company) return;

      const { data: electionsData } = await supabase
        .from('elections')
        .select('*')
        .eq('company_id', company.id)
        .order('created_at', { ascending: false });

      if (electionsData) {
        const enrichedElections = await Promise.all(
          electionsData.map(async (election) => {
            const { count: candidateCount } = await supabase
              .from('candidates')
              .select('*', { count: 'exact', head: true })
              .eq('election_id', election.id);

            const { count: voterCount } = await supabase
              .from('voters')
              .select('*', { count: 'exact', head: true })
              .eq('election_id', election.id);

            const { count: voteCount } = await supabase
              .from('votes')
              .select('*', { count: 'exact', head: true })
              .eq('election_id', election.id);

            return {
              ...election,
              candidateCount: candidateCount || 0,
              voterCount: voterCount || 0,
              voteCount: voteCount || 0
            };
          })
        );
        setElections(enrichedElections);
      }
    } catch (error: any) {
      console.error('Error fetching elections:', error);
      toast.error("Failed to load elections");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);

    try {
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!company) throw new Error("Company not found");

      const { error } = await supabase
        .from('elections')
        .insert({
          company_id: company.id,
          title: newElection.title,
          description: newElection.description,
          status: 'draft',
          start_time: newElection.start_time || null,
          end_time: newElection.end_time || null
        });

      if (error) throw error;

      toast.success("Election created!");
      setShowCreateDialog(false);
      setNewElection({ title: "", description: "", start_time: "", end_time: "" });
      fetchElections();
    } catch (error: any) {
      console.error('Error creating election:', error);
      toast.error(error.message || "Failed to create election");
    } finally {
      setCreating(false);
    }
  };

  const handleStartElection = async (electionId: string) => {
    try {
      const { error } = await supabase
        .from('elections')
        .update({ status: 'active' })
        .eq('id', electionId);

      if (error) throw error;
      toast.success("Election started!");
      fetchElections();
    } catch (error: any) {
      toast.error(error.message || "Failed to start election");
    }
  };

  const handleEndElection = async (electionId: string) => {
    try {
      const { error } = await supabase
        .from('elections')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', electionId);

      if (error) throw error;

      await supabase.functions.invoke('send-election-results', {
        body: { electionId }
      });

      toast.success("Election ended! Results sent to voters.");
      fetchElections();
    } catch (error: any) {
      toast.error(error.message || "Failed to end election");
    }
  };

  const handleDeleteElection = async (electionId: string) => {
    if (!confirm("Are you sure? This will delete all related data.")) return;

    try {
      await supabase.from('votes').delete().eq('election_id', electionId);
      await supabase.from('voters').delete().eq('election_id', electionId);
      await supabase.from('candidates').delete().eq('election_id', electionId);
      await supabase.from('elections').delete().eq('id', electionId);

      toast.success("Election deleted!");
      fetchElections();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete election");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-success/20 text-success border-success/30"><Play className="h-3 w-3 mr-1" />Active</Badge>;
      case 'ended':
        return <Badge className="bg-muted text-muted-foreground"><CheckCircle className="h-3 w-3 mr-1" />Ended</Badge>;
      default:
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Draft</Badge>;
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
          
          <main className="flex-1 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-serif font-bold">Elections</h1>
                <p className="text-muted-foreground mt-1">Create and manage your elections</p>
              </div>
              
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-primary hover:bg-primary/90">
                    <Plus className="h-4 w-4" />
                    Create Election
                  </Button>
                </DialogTrigger>
                <DialogContent className="card-elevated border-border/50">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-serif">Create New Election</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Election Title</Label>
                      <Input
                        id="title"
                        placeholder="Annual Board Election 2024"
                        value={newElection.title}
                        onChange={(e) => setNewElection({ ...newElection, title: e.target.value })}
                        required
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        placeholder="Describe the purpose of this election..."
                        value={newElection.description}
                        onChange={(e) => setNewElection({ ...newElection, description: e.target.value })}
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="start_time">Start Time (Optional)</Label>
                        <Input
                          id="start_time"
                          type="datetime-local"
                          value={newElection.start_time}
                          onChange={(e) => setNewElection({ ...newElection, start_time: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="end_time">End Time (Optional)</Label>
                        <Input
                          id="end_time"
                          type="datetime-local"
                          value={newElection.end_time}
                          onChange={(e) => setNewElection({ ...newElection, end_time: e.target.value })}
                        />
                      </div>
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-primary hover:bg-primary/90"
                      disabled={creating}
                    >
                      {creating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        'Create Election'
                      )}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {elections.length === 0 ? (
              <Card className="card-elevated border-border/50">
                <CardContent className="p-12 text-center">
                  <Vote className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                  <p className="text-muted-foreground mb-4">No elections created yet</p>
                  <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Create Your First Election
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {elections.map((election) => (
                  <Card key={election.id} className="card-elevated border-border/50 overflow-hidden">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-lg font-semibold line-clamp-1">
                          {election.title}
                        </CardTitle>
                        {getStatusBadge(election.status)}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {election.description || "No description"}
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 bg-secondary/30 rounded-lg">
                          <Users className="h-4 w-4 mx-auto mb-1 text-primary" />
                          <p className="text-lg font-bold">{election.candidateCount}</p>
                          <p className="text-xs text-muted-foreground">Candidates</p>
                        </div>
                        <div className="p-2 bg-secondary/30 rounded-lg">
                          <Users className="h-4 w-4 mx-auto mb-1 text-chart-2" />
                          <p className="text-lg font-bold">{election.voterCount}</p>
                          <p className="text-xs text-muted-foreground">Voters</p>
                        </div>
                        <div className="p-2 bg-secondary/30 rounded-lg">
                          <Vote className="h-4 w-4 mx-auto mb-1 text-chart-3" />
                          <p className="text-lg font-bold">{election.voteCount}</p>
                          <p className="text-xs text-muted-foreground">Votes</p>
                        </div>
                      </div>

                      {(election.start_time || election.end_time) && (
                        <div className="text-xs text-muted-foreground space-y-1">
                          {election.start_time && (
                            <div className="flex items-center gap-2">
                              <Calendar className="h-3 w-3" />
                              <span>Start: {new Date(election.start_time).toLocaleString()}</span>
                            </div>
                          )}
                          {election.end_time && (
                            <div className="flex items-center gap-2">
                              <Calendar className="h-3 w-3" />
                              <span>End: {new Date(election.end_time).toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex gap-2 pt-2 border-t border-border/30">
                        {election.status === 'draft' && (
                          <>
                            <Button 
                              size="sm" 
                              className="flex-1 gap-1"
                              onClick={() => handleStartElection(election.id)}
                            >
                              <Play className="h-3 w-3" />
                              Start
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => navigate(`/company/election/${election.id}`)}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteElection(election.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                        {election.status === 'active' && (
                          <>
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="flex-1"
                              onClick={() => navigate(`/company/election/${election.id}`)}
                            >
                              Manage
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              className="gap-1"
                              onClick={() => handleEndElection(election.id)}
                            >
                              <Square className="h-3 w-3" />
                              End
                            </Button>
                          </>
                        )}
                        {election.status === 'ended' && (
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="flex-1 gap-1"
                            onClick={() => navigate(`/company/results/${election.id}`)}
                          >
                            <Trophy className="h-3 w-3" />
                            View Results
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}