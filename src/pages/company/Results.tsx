import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/components/layout/CompanySidebar";
import { CompanyTopbar } from "@/components/layout/CompanyTopbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Loader2, ArrowLeft, Trophy, Users, Vote, 
  TrendingUp, CheckCircle, Award, Share2
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Candidate {
  id: string;
  name: string;
  vote_count: number;
  image_url: string;
}

const COLORS = ['hsl(227, 71%, 64%)', 'hsl(200, 70%, 60%)', 'hsl(280, 70%, 65%)', 'hsl(340, 75%, 60%)', 'hsl(50, 70%, 60%)'];

export default function Results() {
  const { electionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [election, setElection] = useState<any>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [totalVoters, setTotalVoters] = useState(0);
  const [totalVoted, setTotalVoted] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/company/login");
      return;
    }
    fetchResults();
  }, [user, electionId, navigate]);

  const fetchResults = async () => {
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
        .select('has_voted')
        .eq('election_id', electionId);

      setTotalVoters(votersData?.length || 0);
      setTotalVoted(votersData?.filter(v => v.has_voted).length || 0);
    } catch (error: any) {
      console.error('Error:', error);
      toast.error("Failed to load results");
    } finally {
      setLoading(false);
    }
  };

  const handleResendResults = async () => {
    try {
      await supabase.functions.invoke('send-election-results', {
        body: { electionId }
      });
      toast.success("Results sent to all voters!");
    } catch (error: any) {
      toast.error("Failed to send results");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen blockchain-bg flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const totalVotes = candidates.reduce((sum, c) => sum + (c.vote_count || 0), 0);
  const winner = candidates[0];
  const turnoutRate = totalVoters > 0 ? Math.round((totalVoted / totalVoters) * 100) : 0;

  const chartData = candidates.map(c => ({
    name: c.name,
    votes: c.vote_count || 0,
    percentage: totalVotes > 0 ? Math.round((c.vote_count / totalVotes) * 100) : 0
  }));

  const pieData = candidates.map(c => ({
    name: c.name,
    value: c.vote_count || 0
  }));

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
                <h1 className="text-3xl font-serif font-bold">Election Results</h1>
                <p className="text-muted-foreground">{election?.title}</p>
              </div>
              <Button variant="outline" className="gap-2" onClick={handleResendResults}>
                <Share2 className="h-4 w-4" />
                Resend to Voters
              </Button>
            </div>

            {/* Winner Banner */}
            {winner && winner.vote_count > 0 && (
              <Card className="card-elevated border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5">
                <CardContent className="p-6">
                  <div className="flex items-center gap-6">
                    <div className="relative">
                      <img 
                        src={winner.image_url} 
                        alt={winner.name}
                        className="w-24 h-24 rounded-xl object-cover ring-4 ring-primary/30"
                      />
                      <div className="absolute -top-2 -right-2 p-2 bg-primary rounded-full">
                        <Trophy className="h-5 w-5 text-primary-foreground" />
                      </div>
                    </div>
                    <div className="flex-1">
                      <Badge className="bg-primary/20 text-primary border-primary/30 mb-2">WINNER</Badge>
                      <h2 className="text-3xl font-bold">{winner.name}</h2>
                      <p className="text-muted-foreground mt-1">
                        {winner.vote_count} votes ({totalVotes > 0 ? Math.round((winner.vote_count / totalVotes) * 100) : 0}%)
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="card-elevated border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Total Voters</p>
                      <p className="text-3xl font-bold mt-1">{totalVoters}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-chart-2/10">
                      <Users className="h-6 w-6 text-chart-2" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="card-elevated border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Votes Cast</p>
                      <p className="text-3xl font-bold mt-1">{totalVotes}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-chart-3/10">
                      <Vote className="h-6 w-6 text-chart-3" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="card-elevated border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Turnout Rate</p>
                      <p className="text-3xl font-bold mt-1">{turnoutRate}%</p>
                    </div>
                    <div className="p-3 rounded-xl bg-success/10">
                      <TrendingUp className="h-6 w-6 text-success" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="card-elevated border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Candidates</p>
                      <p className="text-3xl font-bold mt-1">{candidates.length}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-primary/10">
                      <Users className="h-6 w-6 text-primary" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="card-elevated border-border/50 lg:col-span-2">
                <CardHeader>
                  <CardTitle>Vote Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "var(--radius)"
                        }}
                        formatter={(value: number) => [`${value} votes`, 'Votes']}
                      />
                      <Bar dataKey="votes" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="card-elevated border-border/50">
                <CardHeader>
                  <CardTitle>Vote Share</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {pieData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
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
                  <div className="mt-4 space-y-2">
                    {candidates.slice(0, 5).map((c, i) => (
                      <div key={c.id} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                          <span className="truncate max-w-[100px]">{c.name}</span>
                        </div>
                        <span className="font-medium">{c.vote_count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* All Candidates */}
            <Card className="card-elevated border-border/50">
              <CardHeader>
                <CardTitle>Final Standings</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {candidates.map((c, index) => (
                    <div key={c.id} className="flex items-center gap-4 p-4 bg-secondary/30 rounded-lg">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                        {index + 1}
                      </div>
                      <img src={c.image_url} alt={c.name} className="w-12 h-12 rounded-lg" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{c.name}</p>
                          {index === 0 && c.vote_count > 0 && (
                            <Award className="h-4 w-4 text-primary" />
                          )}
                        </div>
                        <div className="w-full bg-muted rounded-full h-2 mt-2">
                          <div 
                            className="bg-primary h-2 rounded-full transition-all"
                            style={{ width: `${totalVotes > 0 ? (c.vote_count / totalVotes) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold">{c.vote_count}</p>
                        <p className="text-sm text-muted-foreground">
                          {totalVotes > 0 ? Math.round((c.vote_count / totalVotes) * 100) : 0}%
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}