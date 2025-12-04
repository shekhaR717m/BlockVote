import { Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import CompanyAuth from "./pages/company/CompanyAuth";
import Elections from "./pages/company/Elections";
import ElectionDetail from "./pages/company/ElectionDetail";
import Results from "./pages/company/Results";
import Dashboard from "./pages/company/Dashboard";
import Candidates from "./pages/company/Candidates";
import Voters from "./pages/company/Voters";
import VoterAuth from "./pages/voter/VoterAuth";
import Vote from "./pages/voter/Vote";
import NotFound from "./pages/NotFound";

const App = () => (
  <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/company/login" element={<CompanyAuth />} />
    <Route path="/company/signup" element={<CompanyAuth />} />
    <Route path="/company/elections" element={<Elections />} />
    <Route path="/company/election/:electionId" element={<ElectionDetail />} />
    <Route path="/company/results/:electionId" element={<Results />} />
    <Route path="/company/dashboard" element={<Dashboard />} />
    <Route path="/company/candidates" element={<Candidates />} />
    <Route path="/company/voters" element={<Voters />} />
    <Route path="/company/create-election" element={<Elections />} />
    <Route path="/voter/login" element={<VoterAuth />} />
    <Route path="/voter/vote" element={<Vote />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

export default App;