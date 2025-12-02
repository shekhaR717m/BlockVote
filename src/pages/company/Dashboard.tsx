import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, UserCheck, Vote, TrendingUp, Loader2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface ElectionData {
  voters: number;
  candidates: number;
  totalVotes: number;
  voteData: Array<{ name: string; votes: number }>;
}

export default function Dashboard() {
  const [electionData, setElectionData] = useState<ElectionData>({
    voters: 0,
    candidates: 0,
    totalVotes: 0,
    voteData: []
  });
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);
  const [electionId, setElectionId] = useState<string>("");
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    
    fetchElectionData();
    
    // Subscribe to real-time vote updates
    const votesChannel = supabase
      .channel('votes-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votes' },
        () => fetchElectionData()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'candidates' },
        () => fetchElectionData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(votesChannel);
    };
  }, [user, navigate]);

  const fetchElectionData = async () => {
    try {
      // Get company
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user!.id)
        .single();

      if (!company) return;

      // Get active election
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

      // Get candidates with vote counts
      const { data: candidates } = await supabase
        .from('candidates')
        .select('*')
        .eq('election_id', election.id);

      // Get voters count
      const { count: votersCount } = await supabase
        .from('voters')
        .select('*', { count: 'exact', head: true })
        .eq('election_id', election.id);

      // Get total votes
      const { count: votesCount } = await supabase
        .from('votes')
        .select('*', { count: 'exact', head: true })
        .eq('election_id', election.id);

      setElectionData({
        voters: votersCount || 0,
        candidates: candidates?.length || 0,
        totalVotes: votesCount || 0,
        voteData: candidates?.map(c => ({
          name: c.name,
          votes: c.vote_count || 0
        })) || []
      });
    } catch (error: any) {
      console.error('Error fetching election data:', error);
      toast.error("Failed to load election data");
    } finally {
      setLoading(false);
    }
  };

  const handleEndElection = async () => {
    setEnding(true);
    
    try {
      // End election
      const { error } = await supabase
        .from('elections')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', electionId);

      if (error) throw error;

      // Send results email
      await supabase.functions.invoke('send-election-results', {
        body: { electionId }
      });

      toast.success("Election ended successfully! Results have been emailed to all voters.");
    } catch (error: any) {
      console.error('Error ending election:', error);
      toast.error(error.message || "Failed to end election");
    } finally {
      setEnding(false);
    }
  };

  const stats = [
    { title: "Voters", value: electionData.voters.toString(), icon: Users, color: "text-chart-2" },
    { title: "Candidates", value: electionData.candidates.toString(), icon: UserCheck, color: "text-chart-1" },
    { title: "Total Votes", value: electionData.totalVotes.toString(), icon: Vote, color: "text-chart-3" },
  ];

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
            <div className="flex justify-between items-center">
              <h1 className="text-3xl font-serif font-bold">Dashboard</h1>
              <Button 
                variant="destructive" 
                onClick={handleEndElection}
                className="glow-effect"
                disabled={ending}
              >
                {ending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Ending...
                  </>
                ) : (
                  'End Election'
                )}
              </Button>
            </div>
            
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {stats.map((stat) => (
                <Card key={stat.title} className="card-elevated border-border/50">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {stat.title}
                    </CardTitle>
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{stat.value}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
            
            {/* Chart */}
            <Card className="card-elevated border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  Vote Distribution (Real-Time)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {electionData.voteData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={electionData.voteData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" stroke="hsl(var(--foreground))" />
                      <YAxis stroke="hsl(var(--foreground))" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "var(--radius)"
                        }}
                      />
                      <Bar dataKey="votes" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                    No candidates added yet
                  </div>
                )}
              </CardContent>
            </Card>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
