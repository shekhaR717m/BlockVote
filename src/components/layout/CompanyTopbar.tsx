import { User } from "lucide-react";

interface CompanyTopbarProps {
  electionName?: string;
  electionDescription?: string;
  companyEmail?: string;
}

export function CompanyTopbar({ 
  electionName = "Test Election", 
  electionDescription = "A demonstration election for testing",
  companyEmail = "company@blockvotes.com"
}: CompanyTopbarProps) {
  return (
    <header className="h-16 border-b border-border bg-card flex items-center justify-between px-6">
      <div className="flex items-center gap-8">
        <h1 className="text-xl font-serif font-bold text-primary">Block Votes</h1>
        
        <div className="flex flex-col">
          <span className="text-sm font-medium text-foreground">{electionName}</span>
          <span className="text-xs text-muted-foreground">{electionDescription}</span>
        </div>
      </div>
      
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">{companyEmail}</span>
        <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
          <User className="h-5 w-5 text-primary" />
        </div>
      </div>
    </header>
  );
}
