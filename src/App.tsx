import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import Landing from "./pages/Landing";
import Room from "./pages/Room";
import type { Member } from "./lib/room";
import FullScreenButton from "./components/FullScreenButton";

export default function App() {
  const [path, setPath] = useState(location.pathname);
  const go = (to: string) => { history.pushState(null, "", to); setPath(to); };
  useEffect(() => {
    const back = () => setPath(location.pathname);
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const code = path.match(/^\/room\/(\d{6})$/)?.[1];
  const saved = code ? sessionStorage.getItem(`me:${code}`) : null;
  const me: Member | null = saved ? JSON.parse(saved) : null;
  return (<>
    {code && me
      ? <Room key={code} code={code} me={me} onLeave={() => { sessionStorage.removeItem(`me:${code}`); go("/"); }} />
      : <Landing key={path} invite={code} onEnter={(c, m) => { sessionStorage.setItem(`me:${c}`, JSON.stringify(m)); go(`/room/${c}`); }} />}
      <FullScreenButton />
    <Toaster theme="dark" position="top-center" />
  </>);
}
