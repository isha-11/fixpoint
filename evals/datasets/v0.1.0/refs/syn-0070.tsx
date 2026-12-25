import { Fan, Lamp, Lightbulb, Lock, Speaker, Tv } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const devices = [
  { id: "ceiling", icon: Lightbulb, name: "Ceiling light", state: "80% brightness", on: true },
  { id: "lamp", icon: Lamp, name: "Reading lamp", state: "Off", on: false },
  { id: "tv", icon: Tv, name: "Television", state: "Standby", on: false },
  { id: "speaker", icon: Speaker, name: "Speaker", state: "Playing", on: true },
  { id: "fan", icon: Fan, name: "Fan", state: "Speed 2", on: true },
  { id: "door", icon: Lock, name: "Front door", state: "Locked", on: true },
];

export default function SmartHome() {
  return (
    <main className="grid min-h-screen content-start gap-5 bg-background px-5 py-8 text-foreground">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold">Hi, Ana</h1>
        <p className="text-muted-foreground">Indoors 21.5 °C · humidity 46%</p>
      </div>
      <Tabs defaultValue="living">
        <TabsList className="w-full" aria-label="Rooms">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="living">Living</TabsTrigger>
          <TabsTrigger value="bedroom">Bedroom</TabsTrigger>
          <TabsTrigger value="kitchen">Kitchen</TabsTrigger>
        </TabsList>
        <TabsContent value="living" className="grid grid-cols-2 gap-3 pt-3">
          {devices.map((d) => (
            <Card key={d.id} className="gap-3 p-4">
              <div className="flex items-center justify-between">
                <d.icon className="size-6" aria-hidden="true" />
                <Switch id={d.id} defaultChecked={d.on} />
              </div>
              <div className="grid">
                <Label htmlFor={d.id}>{d.name}</Label>
                <span className="text-sm text-muted-foreground">{d.state}</span>
              </div>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </main>
  );
}
