import { 
  LayoutDashboard, Users, UserCheck, LogOut, 
  Vote, Shield, Plus, Settings 
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from "@/components/ui/sidebar";

const mainMenuItems = [
  { title: "Dashboard", url: "/company/dashboard", icon: LayoutDashboard },
  { title: "Candidates", url: "/company/candidates", icon: Users },
  { title: "Voters", url: "/company/voters", icon: UserCheck },
];

const actionItems = [
  { title: "Create Election", url: "/company/create-election", icon: Plus },
];

export function CompanySidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarContent className="bg-sidebar">
        <div className="px-6 py-6">
          <h2 className="text-2xl font-serif font-bold text-primary">BlockVotes</h2>
          <p className="text-xs text-sidebar-foreground/60 mt-1">Admin Console</p>
        </div>
        
        <SidebarGroup>
          <SidebarGroupLabel className="px-6 text-xs text-sidebar-foreground/50 uppercase tracking-wider">
            Management
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      className={`flex items-center gap-3 px-6 py-3 transition-all duration-200 ${
                        isActive(item.url) 
                          ? 'bg-primary/10 text-primary border-r-2 border-primary' 
                          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-primary'
                      }`}
                      activeClassName=""
                    >
                      <item.icon className="h-5 w-5" />
                      <span className="font-medium">{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="px-6 text-xs text-sidebar-foreground/50 uppercase tracking-wider">
            Actions
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {actionItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      className={`flex items-center gap-3 px-6 py-3 transition-all duration-200 ${
                        isActive(item.url) 
                          ? 'bg-primary/10 text-primary border-r-2 border-primary' 
                          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-primary'
                      }`}
                      activeClassName=""
                    >
                      <item.icon className="h-5 w-5" />
                      <span className="font-medium">{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className="border-t border-sidebar-border p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton 
              onClick={handleSignOut}
              className="flex items-center gap-3 px-6 py-3 text-sidebar-foreground hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer w-full"
            >
              <LogOut className="h-5 w-5" />
              <span className="font-medium">Sign Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
