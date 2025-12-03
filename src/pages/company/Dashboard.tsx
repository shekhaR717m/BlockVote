import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Users, UserCheck, Vote, TrendingUp, Loader2, 
  Activity, Clock, CheckCircle, AlertTriangle 
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface ElectionData {
  voters: number;
  candidates: number;
  totalVotes: number;
  votedCount: number;
  voteData: Array<{ name: string; votes: number }>;
  electionTitle: string;
}

const COLORS = ['hsl(227, 71%, 64%)', 'hsl(200, 70%, 60%)', 'hsl(280, 70%, 65%)', 'hsl(340, 75%, 60%)', 'hsl(50, 70%, 60%)'];

export default function Dashboard() {
  const [electionData, setElectionData] = useState<ElectionData>({
    voters: 0,
    candidates: 0,
    totalVotes: 0,
    votedCount: 0,
    voteData: [],
    electionTitle: ""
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

      const { data: candidates } = await supabase
        .from('candidates')
        .select('*')
        .eq('election_id', election.id);

      const { data: votersData } = await supabase
        .from('voters')
        .select('has_voted')
        .eq('election_id', election.id);

      const { count: votesCount } = await supabase
        .from('votes')
        .select('*', { count: 'exact', head: true })
        .eq('election_id', election.id);

      const votedCount = votersData?.filter(v => v.has_voted).length || 0;

      setElectionData({
        voters: votersData?.length || 0,
        candidates: candidates?.length || 0,
        totalVotes: votesCount || 0,
        votedCount,
        voteData: candidates?.map(c => ({
          name: c.name,
          votes: c.vote_count || 0
        })) || [],
        electionTitle: election.title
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
      const { error } = await supabase
        .from('elections')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', electionId);

      if (error) throw error;

      await supabase.functions.invoke('send-election-results', {
        body: { electionId }
      });

      toast.success("Election ended! Results emailed to all voters.");
      navigate("/company/create-election");
    } catch (error: any) {
      console.error('Error ending election:', error);
      toast.error(error.message || "Failed to end election");
    } finally {
      setEnding(false);
    }
  };

  const stats = [
    { 
      title: "Total Voters", 
      value: electionData.voters.toString(), 
      icon: Users, 
      color: "text-chart-2",
      bg: "bg-chart-2/10"
    },
    { 
      title: "Candidates", 
      value: electionData.candidates.toString(), 
      icon: UserCheck, 
      color: "text-chart-1",
      bg: "bg-chart-1/10"
    },
    { 
      title: "Votes Cast", 
      value: electionData.totalVotes.toString(), 
      icon: Vote, 
      color: "text-chart-3",
      bg: "bg-chart-3/10"
    },
    { 
      title: "Participation", 
      value: electionData.voters > 0 
        ? `${Math.round((electionData.votedCount / electionData.voters) * 100)}%` 
        : "0%", 
      icon: TrendingUp, 
      color: "text-success",
      bg: "bg-success/10"
    },
  ];

  const participationData = [
    { name: 'Voted', value: electionData.votedCount },
    { name: 'Pending', value: electionData.voters - electionData.votedCount }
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
            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-serif font-bold">Dashboard</h1>
                  <Badge className="bg-success/20 text-success border-success/30">
                    <Activity className="h-3 w-3 mr-1" />
                    Live
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1">{electionData.electionTitle}</p>
              </div>
              
              <Button 
                variant="destructive" 
                onClick={handleEndElection}
                className="glow-effect gap-2"
                disabled={ending}
              >
                {ending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Ending...
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4" />
                    End Election
                  </>
                )}
              </Button>
            </div>
            
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {stats.map((stat) => (
                <Card key={stat.title} className="card-elevated border-border/50 overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                        <p className="text-3xl font-bold mt-2">{stat.value}</p>
                      </div>
                      <div className={`p-3 rounded-xl ${stat.bg}`}>
                        <stat.icon className={`h-6 w-6 ${stat.color}`} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            
            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Vote Distribution */}
              <Card className="card-elevated border-border/50 lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    Vote Distribution
                    <Badge variant="secondary" className="ml-auto text-xs">
                      <Clock className="h-3 w-3 mr-1" />
                      Real-time
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {electionData.voteData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={electionData.voteData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="name" 
                          stroke="hsl(var(--muted-foreground))" 
                          fontSize={12}
                        />
                        <YAxis 
                          stroke="hsl(var(--muted-foreground))" 
                          fontSize={12}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "var(--radius)",
                            fontSize: 12
                          }}
                        />
                        <Bar 
                          dataKey="votes" 
                          fill="hsl(var(--primary))" 
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                      <Users className="h-12 w-12 mb-3 opacity-50" />
                      <p>No candidates added yet</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Participation */}
              <Card className="card-elevated border-border/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-success" />
                    Participation
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {electionData.voters > 0 ? (
                    <div className="space-y-4">
                      <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                          <Pie
                            data={participationData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {participationData.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={index === 0 ? 'hsl(142, 76%, 36%)' : 'hsl(var(--muted))'} 
                              />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: "hsl(var(--card))",
                              border: "1px solid hsl(var(--border))",
                              borderRadius: "var(--radius)"
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      
                      <div className="flex justify-center gap-6 text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full bg-success" />
                          <span>Voted ({electionData.votedCount})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full bg-muted" />
                          <span>Pending ({electionData.voters - electionData.votedCount})</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground">
                      <UserCheck className="h-12 w-12 mb-3 opacity-50" />
                      <p>No voters registered</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
