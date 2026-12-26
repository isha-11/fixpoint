import { useState } from "react";
import {
  Activity,
  Bell,
  BookMarked,
  BookOpen,
  ChevronDown,
  CircleCheck,
  CircleDot,
  CirclePlay,
  Code,
  Eye,
  GitFork,
  GitPullRequest,
  type LucideIcon,
  Package,
  Plus,
  Rss,
  Search,
  Settings,
  SquareKanban,
  Star,
  Tag,
  Coffee,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type Label = "enhancement" | "bug" | "good first issue" | "needs-design";
type State = "open" | "closed";

interface Issue {
  id: number;
  title: string;
  label: Label;
}

const issues: Issue[] = [
  { id: 9, title: "Show traffic delay legend on map", label: "enhancement" },
  { id: 8, title: "Bulk-assign drivers to routes", label: "bug" },
  { id: 7, title: "Rename 'Depot' to 'Hub' throughout the UI", label: "good first issue" },
  { id: 6, title: "Dark mode for driver view", label: "needs-design" },
  { id: 5, title: "Map tiles fail to load offline", label: "enhancement" },
  { id: 4, title: "Support multi-stop pickups", label: "bug" },
  { id: 3, title: "ETA drifts by 10+ minutes on long routes", label: "good first issue" },
  { id: 2, title: "Add CSV export for daily route summary", label: "needs-design" },
  { id: 1, title: "Route optimizer ignores time windows", label: "enhancement" },
];

const labelStyles: Record<Label, string> = {
  enhancement: "bg-chart-3 text-primary-foreground",
  bug: "bg-destructive text-primary-foreground",
  "good first issue": "bg-chart-2 text-foreground",
  "needs-design": "bg-primary text-primary-foreground",
};

const siteLinks = ["Issues", "Pull Requests", "Milestones", "Explore"];

const repoTabs: { name: string; icon: LucideIcon; count?: number }[] = [
  { name: "Code", icon: Code },
  { name: "Issues", icon: CircleDot, count: issues.length },
  { name: "Pull Requests", icon: GitPullRequest },
  { name: "Actions", icon: CirclePlay },
  { name: "Packages", icon: Package },
  { name: "Projects", icon: SquareKanban },
  { name: "Releases", icon: Tag },
  { name: "Wiki", icon: BookOpen },
  { name: "Activity", icon: Activity },
];

const filters: { name: string; options: string[]; disabled?: boolean }[] = [
  { name: "Milestone", options: ["No milestone"] },
  { name: "Project", options: [], disabled: true },
  { name: "Author", options: ["demo"] },
  { name: "Assignee", options: ["No assignee"] },
  { name: "Type", options: ["All issues", "Created by you"] },
];

function FilterMenu({
  name,
  options,
  disabled,
  onSelect,
}: {
  name: string;
  options: string[];
  disabled?: boolean;
  onSelect?: (option: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="font-normal" disabled={disabled}>
          {name}
          <ChevronDown aria-hidden="true" className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {options.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => onSelect?.(option)}>
            {option}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RepoTab({ name, icon: Icon, count }: { name: string; icon: LucideIcon; count?: number }) {
  const current = name === "Issues";
  return (
    <a
      href={`#${name.toLowerCase().replace(" ", "-")}`}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm whitespace-nowrap hover:border-border",
        current && "border-foreground font-semibold hover:border-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
      {name}
      {count !== undefined && (
        <Badge variant="secondary" className="rounded-sm border-border px-1.5">
          {count}
        </Badge>
      )}
    </a>
  );
}

function IssueRow({
  issue,
  selected,
  onSelectedChange,
}: {
  issue: Issue;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
}) {
  return (
    <li className="flex items-start gap-4 border-b pt-2.5 pb-3">
      <Checkbox
        className="mt-1"
        aria-label={`Select issue ${issue.id}: ${issue.title}`}
        checked={selected}
        onCheckedChange={(value) => onSelectedChange(value === true)}
      />
      <div className="flex min-w-0 gap-2">
        <CircleDot aria-hidden="true" className="mt-1 size-4 shrink-0 text-chart-2" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <h2 className="text-base font-medium">
              <a href={`#issue-${issue.id}`} className="hover:underline">
                {issue.title}
              </a>
            </h2>
            <Badge className={cn("rounded-sm px-1.5 font-semibold", labelStyles[issue.label])}>
              {issue.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            #{issue.id} opened 1 minute ago by demo
          </p>
        </div>
      </div>
    </li>
  );
}

export default function IssueTracker() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>("open");
  const [label, setLabel] = useState<string>("All labels");
  const [oldestFirst, setOldestFirst] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  const matching =
    state === "closed"
      ? []
      : issues.filter(
          (issue) =>
            issue.title.toLowerCase().includes(query.trim().toLowerCase()) &&
            (label === "All labels" || issue.label === label),
        );
  const visible = oldestFirst ? [...matching].reverse() : matching;
  const selectedVisible = visible.filter((issue) => selected.includes(issue.id)).length;
  const allSelected = visible.length > 0 && selectedVisible === visible.length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-sidebar">
        <div className="flex h-12 items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-6">
            <a href="#home" aria-label="Gitea home" className="flex size-8 shrink-0 items-center justify-center">
              <Coffee aria-hidden="true" className="size-6 text-chart-2" />
            </a>
            <nav aria-label="Site" className="hidden md:block">
              <ul className="flex gap-2">
                {siteLinks.map((link) => (
                  <li key={link}>
                    <Button asChild variant="ghost" size="sm" className="font-normal">
                      <a href={`#site-${link.toLowerCase().replace(" ", "-")}`}>{link}</a>
                    </Button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label="Notifications">
              <Bell aria-hidden="true" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" aria-label="Create new">
                  <Plus aria-hidden="true" />
                  <ChevronDown aria-hidden="true" className="size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>New repository</DropdownMenuItem>
                <DropdownMenuItem>New organization</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" aria-label="Account menu for demo">
                  <Avatar size="sm">
                    <AvatarFallback className="bg-chart-2 text-foreground">D</AvatarFallback>
                  </Avatar>
                  <ChevronDown aria-hidden="true" className="size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>Profile</DropdownMenuItem>
                <DropdownMenuItem>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main>
        <div className="border-b bg-sidebar px-4 pt-3 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 text-lg">
              <BookMarked aria-hidden="true" className="size-6" />
              <span>
                <a href="#northwind" className="hover:underline">northwind</a>
                {" / "}
                <a href="#route-planner" className="hover:underline">route-planner</a>
              </span>
            </h1>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" aria-label="RSS feed">
                <Rss aria-hidden="true" />
              </Button>
              <Button variant="outline" size="sm">
                <Eye aria-hidden="true" />
                Watching
                <Badge variant="secondary" className="rounded-sm px-1.5">1</Badge>
              </Button>
              <Button variant="outline" size="sm">
                <Star aria-hidden="true" />
                Star
                <Badge variant="secondary" className="rounded-sm px-1.5">0</Badge>
              </Button>
              <Button variant="outline" size="sm">
                <GitFork aria-hidden="true" />
                Fork
                <Badge variant="secondary" className="rounded-sm px-1.5">0</Badge>
              </Button>
            </div>
          </div>
          <nav aria-label="Repository" className="mt-1 overflow-x-auto">
            <ul className="flex">
              {repoTabs.map((tab) => (
                <li key={tab.name}>
                  <RepoTab {...tab} />
                </li>
              ))}
              <li className="ml-auto">
                <RepoTab name="Settings" icon={Settings} />
              </li>
            </ul>
          </nav>
        </div>

        <div className="px-4 py-3.5 sm:px-8">
          <div className="flex flex-wrap gap-2">
            <InputGroup className="w-full md:w-auto md:flex-1">
              <InputGroupInput
                type="search"
                aria-label="Search issues"
                placeholder="Search..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Search">
                  <Search aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <Button asChild variant="outline" className="font-normal">
              <a href="#labels">Labels</a>
            </Button>
            <Button asChild variant="outline" className="font-normal">
              <a href="#milestones">Milestones</a>
            </Button>
            <Button asChild className="bg-chart-3 font-normal hover:bg-chart-3/90">
              <a href="#new-issue">New Issue</a>
            </Button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3.5">
              <Checkbox
                aria-label="Select all issues"
                checked={allSelected ? true : selectedVisible > 0 ? "indeterminate" : false}
                onCheckedChange={(value) =>
                  setSelected(value === true ? visible.map((issue) => issue.id) : [])
                }
              />
              <ToggleGroup
                type="single"
                variant="outline"
                aria-label="Issue state"
                value={state}
                onValueChange={(value) => value && setState(value as State)}
              >
                <ToggleGroupItem value="open" className="px-3 font-normal">
                  <CircleDot aria-hidden="true" />
                  {issues.length} Open
                </ToggleGroupItem>
                <ToggleGroupItem value="closed" className="px-3 font-normal">
                  <CircleCheck aria-hidden="true" />0 Closed
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="flex flex-wrap lg:gap-4">
              <FilterMenu
                name="Label"
                options={["All labels", ...Object.keys(labelStyles)]}
                onSelect={setLabel}
              />
              {filters.map((filter) => (
                <FilterMenu key={filter.name} {...filter} />
              ))}
              <FilterMenu
                name="Sort"
                options={["Newest", "Oldest"]}
                onSelect={(option) => setOldestFirst(option === "Oldest")}
              />
            </div>
          </div>

          {visible.length > 0 ? (
            <ul aria-label="Issues">
              {visible.map((issue) => (
                <IssueRow
                  key={issue.id}
                  issue={issue}
                  selected={selected.includes(issue.id)}
                  onSelectedChange={(value) =>
                    setSelected((current) =>
                      value ? [...current, issue.id] : current.filter((id) => id !== issue.id),
                    )
                  }
                />
              ))}
            </ul>
          ) : (
            <p role="status" className="py-12 text-center text-muted-foreground">
              No issues match these filters.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
