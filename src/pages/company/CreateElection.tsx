import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info, Loader2, Vote, Users, Shield } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export default function CreateElection() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasActiveElection, setHasActiveElection] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    checkActiveElection();
  }, [user, navigate]);

  const checkActiveElection = async () => {
    try {
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!company) {
        setLoading(false);
        return;
      }

      const { data: election } = await supabase
        .from('elections')
        .select('id')
        .eq('company_id', company.id)
        .eq('status', 'active')
        .maybeSingle();

      if (election) {
        setHasActiveElection(true);
      }
    } catch (error) {
      console.error('Error checking election:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setIsSubmitting(true);
    
    try {
      const { data: company, error: companyError } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (companyError) throw companyError;

      const { error: electionError } = await supabase
        .from('elections')
        .insert({
          company_id: company.id,
          title,
          description,
          status: 'active'
        });

      if (electionError) throw electionError;

      toast.success("Election created successfully!");
      navigate("/company/dashboard");
    } catch (error: any) {
      console.error('Error creating election:', error);
      toast.error(error.message || "Failed to create election");
    } finally {
      setIsSubmitting(false);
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
            <div className="max-w-2xl mx-auto space-y-6">
              <div>
                <h1 className="text-3xl font-serif font-bold">Create Election</h1>
                <p className="text-muted-foreground mt-1">Set up a new blockchain-powered election</p>
              </div>

              {hasActiveElection && (
                <Alert className="bg-chart-4/10 border-chart-4/30">
                  <Info className="h-4 w-4 text-chart-4" />
                  <AlertDescription className="text-foreground">
                    You have an active election. Creating a new one will be available after ending the current election.
                  </AlertDescription>
                </Alert>
              )}

              <Card className="card-elevated border-border/50">
                <CardHeader>
                  <CardTitle className="text-xl font-serif flex items-center gap-2">
                    <Vote className="h-5 w-5 text-primary" />
                    Election Details
                  </CardTitle>
                </CardHeader>
                
                <CardContent className="space-y-6">
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Election Title</Label>
                      <Input
                        id="title"
                        placeholder="e.g., Annual Board Election 2024"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                        disabled={hasActiveElection}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        placeholder="Describe the purpose and scope of this election..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={4}
                        required
                        disabled={hasActiveElection}
                      />
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-primary hover:bg-primary/90"
                      disabled={isSubmitting || hasActiveElection}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        'Create Election'
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Info Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="card-elevated border-border/50">
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Users className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">Add Candidates & Voters</p>
                      <p className="text-sm text-muted-foreground">
                        After creating, add candidates and register voters
                      </p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="card-elevated border-border/50">
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-success/10">
                      <Shield className="h-5 w-5 text-success" />
                    </div>
                    <div>
                      <p className="font-medium">Blockchain Secured</p>
                      <p className="text-sm text-muted-foreground">
                        All votes are recorded on Sepolia testnet
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
