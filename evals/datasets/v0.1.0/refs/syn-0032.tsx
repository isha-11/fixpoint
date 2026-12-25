import { BarChart3, FileText, FolderKanban, Home, Inbox, Settings, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const main = [
  { icon: Home, label: "Home", active: false },
  { icon: Inbox, label: "Inbox", active: false },
  { icon: FolderKanban, label: "Projects", active: true },
  { icon: FileText, label: "Docs", active: false },
];
const workspace = [
  { icon: Users, label: "Members" },
  { icon: BarChart3, label: "Reports" },
  { icon: Settings, label: "Settings" },
];

export default function AppShell() {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <p className="px-2 py-1 text-base font-semibold">Northwind</p>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {main.map((i) => (
                  <SidebarMenuItem key={i.label}>
                    <SidebarMenuButton asChild isActive={i.active}>
                      <a href={`/${i.label.toLowerCase()}`}>
                        <i.icon aria-hidden="true" />
                        <span>{i.label}</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground">Workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {workspace.map((i) => (
                  <SidebarMenuItem key={i.label}>
                    <SidebarMenuButton asChild>
                      <a href={`/${i.label.toLowerCase()}`}>
                        <i.icon aria-hidden="true" />
                        <span>{i.label}</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <div className="flex items-center gap-2 p-2">
            <Avatar className="size-8">
              <AvatarFallback className="text-foreground">AO</AvatarFallback>
            </Avatar>
            <div className="grid text-sm">
              <span className="font-medium">Amara Okafor</span>
              <span>amara@northwind.io</span>
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex items-center gap-2 border-b px-4 py-3">
          <SidebarTrigger />
          <h1 className="text-lg font-semibold">Projects</h1>
        </header>
        <main className="flex flex-1 items-center justify-center p-6">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderKanban aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No projects yet</EmptyTitle>
              <EmptyDescription>
                Create a project to start organising your team's work.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button>Create project</Button>
            </EmptyContent>
          </Empty>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
