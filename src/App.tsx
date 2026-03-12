import { useState } from 'react';
import Sidebar from './components/Sidebar';
import Matcher from './components/Matcher';
import LocalEngine from './components/LocalEngine';
import Settings from './components/Settings';

export default function App() {
  const [activeTab, setActiveTab] = useState('matcher');

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 font-sans overflow-hidden">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="flex-1 overflow-y-auto">
        {activeTab === 'matcher' && <Matcher />}
        {activeTab === 'engine' && <LocalEngine />}
        {activeTab === 'settings' && <Settings />}
      </main>
    </div>
  );
}

