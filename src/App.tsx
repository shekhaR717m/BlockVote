import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import CompanyAuth from "./pages/company/CompanyAuth";
import CreateElection from "./pages/company/CreateElection";
import Dashboard from "./pages/company/Dashboard";
import Candidates from "./pages/company/Candidates";
import Voters from "./pages/company/Voters";
import VoterAuth from "./pages/voter/VoterAuth";
import Vote from "./pages/voter/Vote";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/company/login" element={<CompanyAuth />} />
          <Route path="/company/signup" element={<CompanyAuth />} />
          <Route path="/company/create-election" element={<CreateElection />} />
          <Route path="/company/dashboard" element={<Dashboard />} />
          <Route path="/company/candidates" element={<Candidates />} />
          <Route path="/company/voters" element={<Voters />} />
          <Route path="/voter/login" element={<VoterAuth />} />
          <Route path="/voter/vote" element={<Vote />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
