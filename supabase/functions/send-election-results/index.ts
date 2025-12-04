import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ElectionResultsRequest {
  electionId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { electionId }: ElectionResultsRequest = await req.json();

    console.log("Fetching election results for:", electionId);

    // Get election details
    const { data: election, error: electionError } = await supabase
      .from("elections")
      .select("*, companies(company_name)")
      .eq("id", electionId)
      .single();

    if (electionError) throw electionError;

    // Get candidates with vote counts
    const { data: candidates, error: candidatesError } = await supabase
      .from("candidates")
      .select("*")
      .eq("election_id", electionId)
      .order("vote_count", { ascending: false });

    if (candidatesError) throw candidatesError;

    const winner = candidates && candidates.length > 0 ? candidates[0] : null;
    const totalVotes = candidates?.reduce((sum, c) => sum + c.vote_count, 0) || 0;

    // Get all voters for this election
    const { data: voters, error: votersError } = await supabase
      .from("voters")
      .select("email")
      .eq("election_id", electionId);

    if (votersError) throw votersError;

    // Prepare results table
    const resultsTable = candidates?.map((c, index) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px; text-align: center;">${index + 1}</td>
        <td style="padding: 12px;">${c.name}</td>
        <td style="padding: 12px; text-align: center;">${c.vote_count}</td>
        <td style="padding: 12px; text-align: center;">${totalVotes > 0 ? ((c.vote_count / totalVotes) * 100).toFixed(1) : 0}%</td>
      </tr>
    `).join('');

    // Send results email to all voters
    const emailPromises = voters?.map(voter => 
      resend.emails.send({
        from: "BlockVotes <onboarding@resend.dev>",
        to: [voter.email],
        subject: `${election.title} - Election Results`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #4A6CFF 0%, #667eea 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
              .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
              .winner-card { background: white; padding: 25px; border-radius: 8px; margin: 20px 0; border: 3px solid #4A6CFF; text-align: center; }
              .results-table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; margin: 20px 0; }
              .results-table th { background: #4A6CFF; color: white; padding: 12px; text-align: left; }
              .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
              .stats { display: flex; justify-content: space-around; margin: 20px 0; }
              .stat-box { text-align: center; }
              .stat-number { font-size: 32px; font-weight: bold; color: #4A6CFF; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1 style="margin: 0; font-size: 28px;">🎉 Election Results</h1>
                <p style="margin: 10px 0 0 0;">${election.title}</p>
              </div>
              <div class="content">
                ${winner ? `
                  <div class="winner-card">
                    <h2 style="color: #4A6CFF; margin-top: 0;">🏆 Winner</h2>
                    <h3 style="font-size: 28px; margin: 10px 0;">${winner.name}</h3>
                    <p style="font-size: 18px; color: #666;">${winner.vote_count} votes (${totalVotes > 0 ? ((winner.vote_count / totalVotes) * 100).toFixed(1) : 0}%)</p>
                  </div>
                ` : '<p>No votes were cast in this election.</p>'}

                <div class="stats">
                  <div class="stat-box">
                    <div class="stat-number">${totalVotes}</div>
                    <div style="color: #666;">Total Votes</div>
                  </div>
                  <div class="stat-box">
                    <div class="stat-number">${candidates?.length || 0}</div>
                    <div style="color: #666;">Candidates</div>
                  </div>
                  <div class="stat-box">
                    <div class="stat-number">${voters?.length || 0}</div>
                    <div style="color: #666;">Registered Voters</div>
                  </div>
                </div>

                <h3>Complete Results:</h3>
                <table class="results-table">
                  <thead>
                    <tr>
                      <th style="text-align: center;">Rank</th>
                      <th>Candidate</th>
                      <th style="text-align: center;">Votes</th>
                      <th style="text-align: center;">Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${resultsTable}
                  </tbody>
                </table>

                <p style="margin-top: 30px; padding: 15px; background: #e0f2fe; border-left: 4px solid #4A6CFF; border-radius: 4px;">
                  <strong>🔐 Blockchain Verified:</strong> All votes have been securely recorded on the blockchain and are permanently immutable.
                </p>

                <div class="footer">
                  <p>© 2024 BlockVotes - Secure Blockchain Voting</p>
                  <p>Organized by ${election.companies?.company_name || 'BlockVotes'}</p>
                  <p>This is an automated message, please do not reply.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `,
      })
    );

    const results = await Promise.all(emailPromises || []);
    console.log(`Results sent to ${results.length} voters`);

    return new Response(
      JSON.stringify({ success: true, emailsSent: results.length }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error sending election results:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
