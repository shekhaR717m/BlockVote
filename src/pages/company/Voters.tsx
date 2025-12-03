import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Loader2, Upload, Wallet, CheckCircle, XCircle, 
  FileText, Users, Shield, Trash2, Link2 
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { 
  connectWallet, 
  switchToSepoliaNetwork, 
  authorizeVoterOnChain,
  authorizeMultipleVoters 
} from "@/lib/web3";

interface Voter {
  id: string;
  email: string;
  has_voted: boolean;
  wallet_address: string | null;
}

export default function Voters() {
  const [voters, setVoters] = useState<Voter[]>([]);
  const [newVoterEmail, setNewVoterEmail] = useState("");
  const [newWalletAddress, setNewWalletAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authorizingAll, setAuthorizingAll] = useState(false);
  const [authorizingId, setAuthorizingId] = useState<string | null>(null);
  const [electionId, setElectionId] = useState<string>("");
  const [electionTitle, setElectionTitle] = useState("");
  const [adminWallet, setAdminWallet] = useState("");
  const [pdfProcessing, setPdfProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const handleConnectAdminWallet = async () => {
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
    
    setAdminWallet(address);
    toast.success("Wallet connected!");
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const tempPassword = Math.random().toString(36).slice(-8);
      
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newVoterEmail,
        password: tempPassword,
        options: {
          data: { full_name: newVoterEmail.split('@')[0] }
        }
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
          has_voted: false,
          wallet_address: newWalletAddress || null
        });

        await supabase.functions.invoke('send-voting-credentials', {
          body: {
            voterEmail: newVoterEmail,
            electionTitle: electionTitle,
            loginUrl: `${window.location.origin}/voter/login`,
            tempPassword: tempPassword
          }
        });

        toast.success("Voter registered and credentials sent!");
        setNewVoterEmail("");
        setNewWalletAddress("");
        fetchVoters();
      }
    } catch (error: any) {
      console.error('Error registering voter:', error);
      toast.error(error.message || "Failed to register voter");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error("Please upload a PDF file");
      return;
    }

    setPdfProcessing(true);
    
    try {
      // Read PDF and extract emails
      const text = await extractTextFromPdf(file);
      const emails = extractEmails(text);
      
      if (emails.length === 0) {
        toast.error("No valid email addresses found in PDF");
        return;
      }

      // Register each voter
      let successCount = 0;
      for (const email of emails) {
        try {
          const tempPassword = Math.random().toString(36).slice(-8);
          
          const { data: authData, error: authError } = await supabase.auth.signUp({
            email,
            password: tempPassword,
            options: { data: { full_name: email.split('@')[0] } }
          });

          if (authError) continue;

          if (authData.user) {
            await supabase.from('user_roles').insert({
              user_id: authData.user.id,
              role: 'voter'
            });

            await supabase.from('voters').insert({
              election_id: electionId,
              user_id: authData.user.id,
              email,
              has_voted: false
            });

            await supabase.functions.invoke('send-voting-credentials', {
              body: {
                voterEmail: email,
                electionTitle: electionTitle,
                loginUrl: `${window.location.origin}/voter/login`,
                tempPassword: tempPassword
              }
            });

            successCount++;
          }
        } catch (err) {
          console.error(`Error registering ${email}:`, err);
        }
      }

      toast.success(`Successfully registered ${successCount} voters from PDF`);
      fetchVoters();
    } catch (error: any) {
      console.error('Error processing PDF:', error);
      toast.error("Failed to process PDF file");
    } finally {
      setPdfProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const extractTextFromPdf = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const typedArray = new Uint8Array(reader.result as ArrayBuffer);
          // Simple text extraction - in production use a proper PDF parser
          let text = '';
          for (let i = 0; i < typedArray.length; i++) {
            const char = String.fromCharCode(typedArray[i]);
            if (char.match(/[a-zA-Z0-9@._\-\s]/)) {
              text += char;
            }
          }
          resolve(text);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  };

  const extractEmails = (text: string): string[] => {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const matches = text.match(emailRegex) || [];
    return [...new Set(matches)]; // Remove duplicates
  };

  const handleAuthorizeWallet = async (voter: Voter) => {
    if (!voter.wallet_address) {
      toast.error("Voter doesn't have a wallet address");
      return;
    }

    if (!adminWallet) {
      toast.error("Please connect your admin wallet first");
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

      // Record blockchain transaction
      await supabase.from('blockchain_transactions').insert({
        transaction_hash: txHash!,
        from_address: adminWallet,
        to_address: contractAddress,
        transaction_type: 'authorize_voter',
        status: 'confirmed',
        related_election_id: electionId,
        metadata: { voter_wallet: voter.wallet_address }
      });

      toast.success(`Voter authorized! TX: ${txHash?.slice(0, 10)}...`);
    } catch (error: any) {
      console.error('Error authorizing voter:', error);
      toast.error(error.message || "Authorization failed");
    } finally {
      setAuthorizingId(null);
    }
  };

  const handleAuthorizeAllWallets = async () => {
    const votersWithWallets = voters.filter(v => v.wallet_address);
    
    if (votersWithWallets.length === 0) {
      toast.error("No voters with wallet addresses to authorize");
      return;
    }

    if (!adminWallet) {
      toast.error("Please connect your admin wallet first");
      return;
    }

    setAuthorizingAll(true);
    const contractAddress = import.meta.env.VITE_VOTING_CONTRACT_ADDRESS;

    try {
      const walletAddresses = votersWithWallets.map(v => v.wallet_address!);
      
      const { success, txHash, error } = await authorizeMultipleVoters(
        contractAddress,
        walletAddresses
      );

      if (!success) {
        toast.error(error || "Bulk authorization failed");
        return;
      }

      await supabase.from('blockchain_transactions').insert({
        transaction_hash: txHash!,
        from_address: adminWallet,
        to_address: contractAddress,
        transaction_type: 'bulk_authorize_voters',
        status: 'confirmed',
        related_election_id: electionId,
        metadata: { voter_count: walletAddresses.length }
      });

      toast.success(`Authorized ${walletAddresses.length} voters! TX: ${txHash?.slice(0, 10)}...`);
    } catch (error: any) {
      console.error('Error authorizing voters:', error);
      toast.error(error.message || "Bulk authorization failed");
    } finally {
      setAuthorizingAll(false);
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

  const handleUpdateWallet = async (voterId: string, walletAddress: string) => {
    try {
      const { error } = await supabase
        .from('voters')
        .update({ wallet_address: walletAddress })
        .eq('id', voterId);

      if (error) throw error;

      toast.success("Wallet address updated!");
      fetchVoters();
    } catch (error: any) {
      console.error('Error updating wallet:', error);
      toast.error(error.message || "Failed to update wallet");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen blockchain-bg flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const votersWithWallets = voters.filter(v => v.wallet_address).length;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full blockchain-bg">
        <CompanySidebar />
        
        <div className="flex-1 flex flex-col">
          <CompanyTopbar />
          
          <main className="flex-1 p-6 space-y-6">
            {/* Header with Stats */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-serif font-bold">Voter Management</h1>
                <p className="text-muted-foreground mt-1">Manage voters and blockchain authorization</p>
              </div>
              
              <div className="flex flex-wrap gap-3">
                <Card className="card-elevated border-border/50 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">{voters.length} Total</span>
                  </div>
                </Card>
                <Card className="card-elevated border-border/50 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-chart-2" />
                    <span className="text-sm font-medium">{votersWithWallets} With Wallets</span>
                  </div>
                </Card>
                <Card className="card-elevated border-border/50 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-success" />
                    <span className="text-sm font-medium">{voters.filter(v => v.has_voted).length} Voted</span>
                  </div>
                </Card>
              </div>
            </div>

            {/* Admin Wallet Connection */}
            <Card className="card-elevated border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  Blockchain Authorization
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {adminWallet ? (
                    <div className="flex items-center gap-2 px-4 py-2 bg-success/10 border border-success/30 rounded-lg">
                      <CheckCircle className="h-4 w-4 text-success" />
                      <span className="text-sm">Admin: {adminWallet.slice(0, 8)}...{adminWallet.slice(-6)}</span>
                    </div>
                  ) : (
                    <Button onClick={handleConnectAdminWallet} variant="outline" className="gap-2">
                      <Wallet className="h-4 w-4" />
                      Connect Admin Wallet
                    </Button>
                  )}
                  
                  {adminWallet && votersWithWallets > 0 && (
                    <Button 
                      onClick={handleAuthorizeAllWallets}
                      disabled={authorizingAll}
                      className="gap-2 bg-primary hover:bg-primary/90"
                    >
                      {authorizingAll ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Authorizing...
                        </>
                      ) : (
                        <>
                          <Link2 className="h-4 w-4" />
                          Authorize All ({votersWithWallets})
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Voter List */}
              <div className="lg:col-span-2 space-y-4">
                <Card className="card-elevated border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Registered Voters</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {voters.length > 0 ? (
                      voters.map((voter) => (
                        <div 
                          key={voter.id} 
                          className="flex items-center gap-4 p-4 bg-secondary/30 rounded-lg border border-border/30"
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            <p className="font-medium truncate">{voter.email}</p>
                            {voter.wallet_address ? (
                              <div className="flex items-center gap-2">
                                <Wallet className="h-3 w-3 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground font-mono">
                                  {voter.wallet_address.slice(0, 10)}...{voter.wallet_address.slice(-8)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">No wallet linked</span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Badge 
                              variant={voter.has_voted ? "default" : "secondary"}
                              className={voter.has_voted ? "bg-success/20 text-success" : ""}
                            >
                              {voter.has_voted ? "Voted" : "Pending"}
                            </Badge>
                            
                            {voter.wallet_address && adminWallet && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAuthorizeWallet(voter)}
                                disabled={authorizingId === voter.id}
                                className="gap-1"
                              >
                                {authorizingId === voter.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Shield className="h-3 w-3" />
                                )}
                                Auth
                              </Button>
                            )}
                            
                            <Button 
                              size="sm" 
                              variant="ghost"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDelete(voter.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                        <p>No voters registered yet</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
              
              {/* Add Voter Panel */}
              <Card className="card-elevated border-border/50 h-fit sticky top-6">
                <CardContent className="p-6">
                  <Tabs defaultValue="single" className="w-full">
                    <TabsList className="grid w-full grid-cols-2 mb-4">
                      <TabsTrigger value="single">Single</TabsTrigger>
                      <TabsTrigger value="bulk">Bulk (PDF)</TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="single" className="space-y-4">
                      <h3 className="text-lg font-serif font-bold">Register Voter</h3>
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
                        
                        <div className="space-y-2">
                          <Label htmlFor="walletAddress">Wallet Address (Optional)</Label>
                          <Input
                            id="walletAddress"
                            value={newWalletAddress}
                            onChange={(e) => setNewWalletAddress(e.target.value)}
                            placeholder="0x..."
                          />
                          <p className="text-xs text-muted-foreground">
                            Pre-link a wallet for blockchain authorization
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
                            'Register Voter'
                          )}
                        </Button>
                      </form>
                    </TabsContent>
                    
                    <TabsContent value="bulk" className="space-y-4">
                      <h3 className="text-lg font-serif font-bold">Upload Voter List</h3>
                      <p className="text-sm text-muted-foreground">
                        Upload a PDF containing email addresses. Each email found will be registered as a voter.
                      </p>
                      
                      <div 
                        className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {pdfProcessing ? (
                          <div className="space-y-2">
                            <Loader2 className="h-10 w-10 mx-auto animate-spin text-primary" />
                            <p className="text-sm text-muted-foreground">Processing PDF...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <FileText className="h-10 w-10 mx-auto text-muted-foreground" />
                            <p className="text-sm font-medium">Click to upload PDF</p>
                            <p className="text-xs text-muted-foreground">PDF files only</p>
                          </div>
                        )}
                      </div>
                      
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        onChange={handlePdfUpload}
                        className="hidden"
                      />
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
