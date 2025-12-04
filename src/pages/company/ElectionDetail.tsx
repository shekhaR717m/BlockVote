import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Loader2, ArrowLeft, Users, UserCheck, Vote, 
  Trash2, Plus, Wallet, CheckCircle, Shield, Link2
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { connectWallet, switchToSepoliaNetwork, authorizeVoterOnChain } from "@/lib/web3";

interface Candidate {
  id: string;
  name: string;
  description: string;
  email: string;
  image_url: string;
  vote_count: number;
}

interface Voter {
  id: string;
  email: string;
  has_voted: boolean;
  wallet_address: string | null;
}

export default function ElectionDetail() {
  const { electionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [election, setElection] = useState<any>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [pendingVoters, setPendingVoters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminWallet, setAdminWallet] = useState("");
  
  const [newCandidate, setNewCandidate] = useState({ name: "", description: "", email: "" });
  const [newVoterEmail, setNewVoterEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authorizingId, setAuthorizingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    fetchData();
  }, [user, electionId, navigate]);

  const fetchData = async () => {
    try {
      const { data: electionData } = await supabase
        .from('elections')
        .select('*')
        .eq('id', electionId)
        .single();

      if (!electionData) {
        navigate("/company/elections");
        return;
      }

      setElection(electionData);

      const { data: candidatesData } = await supabase
        .from('candidates')
        .select('*')
        .eq('election_id', electionId)
        .order('vote_count', { ascending: false });

      setCandidates(candidatesData || []);

      const { data: votersData } = await supabase
        .from('voters')
        .select('*')
        .eq('election_id', electionId)
        .order('created_at', { ascending: true });

      setVoters(votersData || []);

      const { data: pending } = await supabase
        .from('voter_registrations')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      setPendingVoters(pending || []);
    } catch (error: any) {
      console.error('Error:', error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleConnectWallet = async () => {
    const { address, error } = await connectWallet();
    if (error) {
      toast.error(error);
      return;
    }
    await switchToSepoliaNetwork();
    setAdminWallet(address);
    toast.success("Wallet connected!");
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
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

      toast.success("Candidate added!");
      setNewCandidate({ name: "", description: "", email: "" });
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to add candidate");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCandidate = async (id: string) => {
    try {
      await supabase.from('candidates').delete().eq('id', id);
      toast.success("Candidate removed!");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to remove candidate");
    }
  };

  const handleAddVoter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const tempPassword = Math.random().toString(36).slice(-8);
      
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newVoterEmail,
        password: tempPassword,
        options: { data: { full_name: newVoterEmail.split('@')[0] } }
      });

      if (authError) throw authError;

      if (authData.user) {
        await supabase.from('user_roles').insert({
          user_id: authData.user.id,
          role: 'voter'
        });

        await supabase.from('voters').insert({
          election_id: electionId,
          user_id: authData.user.id,
          email: newVoterEmail,
          has_voted: false
        });

        await supabase.functions.invoke('send-voting-credentials', {
          body: {
            voterEmail: newVoterEmail,
            electionTitle: election.title,
            loginUrl: `${window.location.origin}/voter/login`,
            tempPassword
          }
        });

        toast.success("Voter added and credentials sent!");
        setNewVoterEmail("");
        fetchData();
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to add voter");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveVoter = async (registration: any) => {
    setSubmitting(true);

    try {
      const tempPassword = Math.random().toString(36).slice(-8);
      
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: registration.email,
        password: tempPassword,
        options: { data: { full_name: registration.full_name || registration.email.split('@')[0] } }
      });

      if (authError) throw authError;

      if (authData.user) {
        await supabase.from('user_roles').insert({
          user_id: authData.user.id,
          role: 'voter'
        });

        await supabase.from('voters').insert({
          election_id: electionId,
          user_id: authData.user.id,
          email: registration.email,
          wallet_address: registration.wallet_address,
          has_voted: false
        });

        await supabase.from('voter_registrations')
          .update({ status: 'approved' })
          .eq('id', registration.id);

        await supabase.functions.invoke('send-voting-credentials', {
          body: {
            voterEmail: registration.email,
            electionTitle: election.title,
            loginUrl: `${window.location.origin}/voter/login`,
            tempPassword
          }
        });

        toast.success("Voter approved and credentials sent!");
        fetchData();
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to approve voter");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectVoter = async (id: string) => {
    try {
      await supabase.from('voter_registrations')
        .update({ status: 'rejected' })
        .eq('id', id);
      toast.success("Registration rejected");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to reject");
    }
  };

  const handleDeleteVoter = async (id: string) => {
    try {
      await supabase.from('voters').delete().eq('id', id);
      toast.success("Voter removed!");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to remove voter");
    }
  };

  const handleAuthorizeWallet = async (voter: Voter) => {
    if (!voter.wallet_address) {
      toast.error("Voter has no wallet address");
      return;
    }
    if (!adminWallet) {
      toast.error("Connect your wallet first");
      return;
    }

    setAuthorizingId(voter.id);
    const contractAddress = import.meta.env.VITE_VOTING_CONTRACT_ADDRESS;

    try {
      const { success, txHash, error } = await authorizeVoterOnChain(
        contractAddress,
        voter.wallet_address
      );

      if (!success) {
        toast.error(error || "Authorization failed");
        return;
      }

      await supabase.from('blockchain_transactions').insert({
        transaction_hash: txHash!,
        from_address: adminWallet,
        to_address: contractAddress,
        transaction_type: 'authorize_voter',
        status: 'confirmed',
        related_election_id: electionId,
        metadata: { voter_wallet: voter.wallet_address }
      });

      toast.success(`Authorized! TX: ${txHash?.slice(0, 10)}...`);
    } catch (error: any) {
      toast.error(error.message || "Failed");
    } finally {
      setAuthorizingId(null);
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
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={() => navigate("/company/elections")}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="flex-1">
                <h1 className="text-3xl font-serif font-bold">{election?.title}</h1>
                <p className="text-muted-foreground">{election?.description}</p>
              </div>
              <Badge className={election?.status === 'active' ? 'bg-success/20 text-success' : 'bg-muted'}>
                {election?.status}
              </Badge>
            </div>

            <Tabs defaultValue="candidates" className="space-y-6">
              <TabsList>
                <TabsTrigger value="candidates" className="gap-2">
                  <Users className="h-4 w-4" />
                  Candidates ({candidates.length})
                </TabsTrigger>
                <TabsTrigger value="voters" className="gap-2">
                  <UserCheck className="h-4 w-4" />
                  Voters ({voters.length})
                </TabsTrigger>
                <TabsTrigger value="pending" className="gap-2">
                  <Vote className="h-4 w-4" />
                  Pending ({pendingVoters.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="candidates" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <Card className="card-elevated border-border/50">
                      <CardHeader><CardTitle>Candidates</CardTitle></CardHeader>
                      <CardContent>
                        {candidates.length > 0 ? (
                          <div className="space-y-3">
                            {candidates.map((c) => (
                              <div key={c.id} className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg">
                                <img src={c.image_url} alt={c.name} className="w-12 h-12 rounded-lg" />
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">{c.name}</p>
                                  <p className="text-sm text-muted-foreground truncate">{c.email}</p>
                                </div>
                                <Badge variant="secondary">{c.vote_count} votes</Badge>
                                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDeleteCandidate(c.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-center text-muted-foreground py-8">No candidates yet</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="card-elevated border-border/50 h-fit">
                    <CardContent className="p-6">
                      <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Plus className="h-4 w-4" /> Add Candidate
                      </h3>
                      <form onSubmit={handleAddCandidate} className="space-y-4">
                        <div className="space-y-2">
                          <Label>Name</Label>
                          <Input
                            value={newCandidate.name}
                            onChange={(e) => setNewCandidate({ ...newCandidate, name: e.target.value })}
                            placeholder="John Doe"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Email</Label>
                          <Input
                            type="email"
                            value={newCandidate.email}
                            onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
                            placeholder="john@example.com"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Description</Label>
                          <Textarea
                            value={newCandidate.description}
                            onChange={(e) => setNewCandidate({ ...newCandidate, description: e.target.value })}
                            placeholder="Brief bio..."
                            rows={3}
                          />
                        </div>
                        <Button type="submit" className="w-full" disabled={submitting}>
                          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add Candidate'}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="voters" className="space-y-6">
                <Card className="card-elevated border-border/50">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <Shield className="h-5 w-5 text-primary" />
                        Blockchain Authorization
                      </CardTitle>
                      {adminWallet ? (
                        <Badge className="bg-success/20 text-success">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          {adminWallet.slice(0, 8)}...{adminWallet.slice(-6)}
                        </Badge>
                      ) : (
                        <Button variant="outline" size="sm" onClick={handleConnectWallet}>
                          <Wallet className="h-4 w-4 mr-2" />
                          Connect Wallet
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                </Card>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <Card className="card-elevated border-border/50">
                      <CardHeader><CardTitle>Registered Voters</CardTitle></CardHeader>
                      <CardContent>
                        {voters.length > 0 ? (
                          <div className="space-y-3">
                            {voters.map((v) => (
                              <div key={v.id} className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg">
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">{v.email}</p>
                                  {v.wallet_address && (
                                    <p className="text-xs text-muted-foreground font-mono">
                                      {v.wallet_address.slice(0, 10)}...{v.wallet_address.slice(-8)}
                                    </p>
                                  )}
                                </div>
                                {v.has_voted ? (
                                  <Badge className="bg-success/20 text-success">Voted</Badge>
                                ) : (
                                  <Badge variant="secondary">Pending</Badge>
                                )}
                                {v.wallet_address && adminWallet && !v.has_voted && (
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => handleAuthorizeWallet(v)}
                                    disabled={authorizingId === v.id}
                                  >
                                    {authorizingId === v.id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Link2 className="h-3 w-3" />
                                    )}
                                  </Button>
                                )}
                                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDeleteVoter(v.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-center text-muted-foreground py-8">No voters yet</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="card-elevated border-border/50 h-fit">
                    <CardContent className="p-6">
                      <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Plus className="h-4 w-4" /> Add Voter
                      </h3>
                      <form onSubmit={handleAddVoter} className="space-y-4">
                        <div className="space-y-2">
                          <Label>Email</Label>
                          <Input
                            type="email"
                            value={newVoterEmail}
                            onChange={(e) => setNewVoterEmail(e.target.value)}
                            placeholder="voter@example.com"
                            required
                          />
                        </div>
                        <Button type="submit" className="w-full" disabled={submitting}>
                          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add & Send Credentials'}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="pending">
                <Card className="card-elevated border-border/50">
                  <CardHeader><CardTitle>Pending Registrations</CardTitle></CardHeader>
                  <CardContent>
                    {pendingVoters.length > 0 ? (
                      <div className="space-y-3">
                        {pendingVoters.map((p) => (
                          <div key={p.id} className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{p.full_name || p.email}</p>
                              <p className="text-sm text-muted-foreground">{p.email}</p>
                              {p.wallet_address && (
                                <p className="text-xs text-muted-foreground font-mono mt-1">
                                  Wallet: {p.wallet_address.slice(0, 10)}...
                                </p>
                              )}
                            </div>
                            <Button size="sm" onClick={() => handleApproveVoter(p)} disabled={submitting}>
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Approve
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleRejectVoter(p.id)}>
                              Reject
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center text-muted-foreground py-8">No pending registrations</p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}