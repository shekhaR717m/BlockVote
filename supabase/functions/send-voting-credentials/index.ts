import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface VotingCredentialsRequest {
  voterEmail: string;
  electionTitle: string;
  loginUrl: string;
  tempPassword?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { voterEmail, electionTitle, loginUrl, tempPassword }: VotingCredentialsRequest = await req.json();

    console.log("Sending voting credentials to:", voterEmail);

    const emailResponse = await resend.emails.send({
      from: "BlockVotes <onboarding@resend.dev>",
      to: [voterEmail],
      subject: `${electionTitle} - Your Voting Credentials`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #4A6CFF 0%, #667eea 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
            .credentials { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4A6CFF; }
            .button { display: inline-block; background: #4A6CFF; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0; font-size: 28px;">BlockVotes</h1>
              <p style="margin: 10px 0 0 0;">Blockchain-Based E-Voting</p>
            </div>
            <div class="content">
              <h2>You're Registered to Vote!</h2>
              <p>You have been registered for the <strong>${electionTitle}</strong> election.</p>
              
              <div class="credentials">
                <h3 style="margin-top: 0;">Your Voting Credentials:</h3>
                <p><strong>Email:</strong> ${voterEmail}</p>
                ${tempPassword ? `<p><strong>Temporary Password:</strong> ${tempPassword}</p>` : ''}
                <p style="margin-top: 15px; color: #666; font-size: 14px;">
                  ⚠️ Please keep these credentials secure. You will need them to cast your vote.
                </p>
              </div>

              <a href="${loginUrl}" class="button">Access Voting Portal</a>

              <p style="margin-top: 30px;">
                <strong>Important:</strong> Connect your MetaMask wallet when voting to ensure your vote is securely recorded on the blockchain.
              </p>

              <p style="color: #666; font-size: 14px;">
                If you didn't expect this email, please ignore it or contact the election administrator.
              </p>

              <div class="footer">
                <p>© 2024 BlockVotes - Secure Blockchain Voting</p>
                <p>This is an automated message, please do not reply.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, data: emailResponse }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending voting credentials:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
