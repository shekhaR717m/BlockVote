import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Voter {
  id: string;
  email: string;
  has_voted: boolean;
}

export default function Voters() {
  const [voters, setVoters] = useState<Voter[]>([]);
  const [newVoterEmail, setNewVoterEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [electionId, setElectionId] = useState<string>("");
  const [electionTitle, setElectionTitle] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    
    fetchVoters();
  }, [user, navigate]);

  const fetchVoters = async () => {
    try {
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!company) return;

      const { data: election } = await supabase
        .from('elections')
        .select('id, title')
        .eq('company_id', company.id)
        .eq('status', 'active')
        .single();

      if (!election) {
        navigate("/company/create-election");
        return;
      }

      setElectionId(election.id);
      setElectionTitle(election.title);

      const { data: votersData, error } = await supabase
        .from('voters')
        .select('*')
        .eq('election_id', election.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setVoters(votersData || []);
    } catch (error: any) {
      console.error('Error fetching voters:', error);
      toast.error("Failed to load voters");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Create voter account
      const tempPassword = Math.random().toString(36).slice(-8);
      
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newVoterEmail,
        password: tempPassword,
        options: {
          data: { full_name: newVoterEmail.split('@')[0] }
        }
      });

      if (authError) throw authError;

      // Add voter role
      if (authData.user) {
        await supabase.from('user_roles').insert({
          user_id: authData.user.id,
          role: 'voter'
        });

        // Register voter for election
        await supabase.from('voters').insert({
          election_id: electionId,
          user_id: authData.user.id,
          email: newVoterEmail,
          has_voted: false
        });

        // Send voting credentials email
        await supabase.functions.invoke('send-voting-credentials', {
          body: {
            voterEmail: newVoterEmail,
            electionTitle: electionTitle,
            loginUrl: `${window.location.origin}/voter/login`,
            tempPassword: tempPassword
          }
        });

        toast.success("Voter registered and credentials sent via email!");
        setNewVoterEmail("");
        fetchVoters();
      }
    } catch (error: any) {
      console.error('Error registering voter:', error);
      toast.error(error.message || "Failed to register voter");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (voterId: string) => {
    try {
      const { error } = await supabase
        .from('voters')
        .delete()
        .eq('id', voterId);

      if (error) throw error;

      toast.success("Voter removed successfully!");
      fetchVoters();
    } catch (error: any) {
      console.error('Error deleting voter:', error);
      toast.error(error.message || "Failed to remove voter");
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
            <h1 className="text-3xl font-serif font-bold mb-6">Voter List</h1>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Voter Cards */}
              <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                {voters.length > 0 ? (
                  voters.map((voter) => (
                    <Card key={voter.id} className="card-elevated border-border/50">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{voter.email}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {voter.has_voted ? '✓ Voted' : 'Not voted yet'}
                            </p>
                          </div>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="border-destructive text-destructive hover:bg-destructive/10 ml-4"
                            onClick={() => handleDelete(voter.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="col-span-2 text-center py-12 text-muted-foreground">
                    No voters registered yet. Add your first voter!
                  </div>
                )}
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
                      <p className="text-xs text-muted-foreground">
                        Login credentials will be sent via email
                      </p>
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
