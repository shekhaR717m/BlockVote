import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

export default function Landing() {
  const navigate = useNavigate();
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.src = "https://images.unsplash.com/photo-1519904981063-b0cf448d479e?w=1920&q=80";
    img.onload = () => setImageLoaded(true);
  }, []);

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden">
      {/* Background Image with Blur */}
      <div 
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
        style={{
          backgroundImage: imageLoaded 
            ? "url('https://images.unsplash.com/photo-1519904981063-b0cf448d479e?w=1920&q=80')"
            : "none",
          filter: "grayscale(100%) blur(4px) brightness(0.3)",
          opacity: imageLoaded ? 1 : 0,
        }}
      />
      
      {/* Network Pattern Overlay */}
      <div className="absolute inset-0 network-pattern opacity-30" />
      
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/70 to-background/90" />
      
      {/* Content */}
      <div className="relative z-10 text-center space-y-8 px-4 animate-in fade-in slide-in-from-bottom-4 duration-1000">
        <div className="space-y-4">
          <h1 className="text-7xl md:text-8xl font-serif font-bold text-primary glow-effect">
            BlockVotes
          </h1>
          
          <p className="text-xl md:text-2xl text-foreground font-light">
            A blockchain-based E-voting system, built with love.
          </p>
          
          <p className="text-lg md:text-xl text-primary font-medium">
            Make your vote count!
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-8">
          <Button 
            size="lg"
            className="w-48 h-14 text-lg bg-primary hover:bg-primary/90 text-primary-foreground glow-effect transition-all hover:scale-105"
            onClick={() => navigate("/company/login")}
          >
            Company
          </Button>
          
          <Button 
            size="lg"
            className="w-48 h-14 text-lg bg-primary hover:bg-primary/90 text-primary-foreground glow-effect transition-all hover:scale-105"
            onClick={() => navigate("/voter/login")}
          >
            Voters
          </Button>
        </div>
      </div>
    </div>
  );
}
