import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, increment } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './AuthContext';
import { PodcastEpisode } from './types';
import { Navbar } from './components/Navbar';
import { PodcastCard } from './components/PodcastCard';
import { AudioPlayer } from './components/AudioPlayer';
import { UploadDialog } from './components/UploadDialog';
import { AIInterviewDialog } from './components/AIInterviewDialog';
import { SeriesDialog } from './components/SeriesDialog';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, Search, Filter, Sparkles, FolderOpen, FolderPlus } from 'lucide-react';
import { Input } from './components/ui/input';
import { Button } from './components/ui/button';
import { Badge } from './components/ui/badge';
import { Series } from './types';

export default function App() {
  const { user, isAuthReady } = useAuth();
  const [podcasts, setPodcasts] = useState<PodcastEpisode[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);
  const [currentEpisode, setCurrentEpisode] = useState<PodcastEpisode | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAIInterviewOpen, setIsAIInterviewOpen] = useState(false);
  const [isSeriesOpen, setIsSeriesOpen] = useState(false);

  // Expose dialog controls to window for Navbar
  useEffect(() => {
    (window as any).openAIInterview = () => setIsAIInterviewOpen(true);
    (window as any).openSeriesDialog = () => setIsSeriesOpen(true);
  }, []);

  const categories = ['全部', '校園生活', '故事分享', '科學知識', '英語學習', '音樂欣賞', 'AI 訪談'];

  useEffect(() => {
    if (!isAuthReady) return;

    const q = query(collection(db, 'podcasts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: PodcastEpisode[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as PodcastEpisode);
      });
      setPodcasts(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'podcasts');
    });

    const qSeries = query(collection(db, 'series'), orderBy('createdAt', 'desc'));
    const unsubscribeSeries = onSnapshot(qSeries, (snapshot) => {
      const items: Series[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Series);
      });
      setSeries(items);
    });

    return () => {
      unsubscribe();
      unsubscribeSeries();
    };
  }, [isAuthReady]);

  const filteredPodcasts = podcasts.filter(p => {
    const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         p.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || selectedCategory === '全部' || p.category === selectedCategory;
    const matchesSeries = !selectedSeriesId || p.seriesId === selectedSeriesId;
    return matchesSearch && matchesCategory && matchesSeries;
  });

  return (
    <div className="min-h-screen bg-[#FFFDF9] font-sans text-[#2D2D2D]">
      <Navbar onUploadClick={() => setIsUploadOpen(true)} />
      
      <main className="max-w-7xl mx-auto px-4 pt-24 pb-32">
        {/* Hero Section */}
        <section className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight text-[#FF6B6B]">
              聽見你的聲音
            </h1>
            <p className="text-xl text-[#666] max-w-2xl mx-auto mb-8">
              專為國小學生打造的 Podcast 平台。分享故事、學習心得，讓全世界都聽見你的精彩生活！
            </p>
            
            <div className="flex flex-col md:flex-row gap-4 justify-center items-center max-w-xl mx-auto">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input 
                  placeholder="搜尋有趣的 Podcast..." 
                  className="pl-10 h-12 rounded-full border-2 border-[#FFD93D] focus-visible:ring-[#FFD93D]"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button 
                onClick={() => setIsUploadOpen(true)}
                className="h-12 px-8 rounded-full bg-[#4D96FF] hover:bg-[#3b82f6] text-white font-bold text-lg shadow-lg hover:shadow-xl transition-all"
              >
                <Mic className="mr-2 w-5 h-5" /> 我要錄音
              </Button>
            </div>
          </motion.div>
        </section>

        {/* Categories */}
        <div className="flex flex-wrap gap-2 mb-6 justify-center">
          {categories.map((cat) => (
            <Badge
              key={cat}
              variant={selectedCategory === cat ? 'default' : 'outline'}
              className={`cursor-pointer px-4 py-2 text-sm rounded-full transition-all ${
                selectedCategory === cat 
                ? 'bg-[#FFD93D] text-[#2D2D2D] hover:bg-[#FFD93D]' 
                : 'hover:border-[#FFD93D] hover:bg-[#FFF9E6]'
              }`}
              onClick={() => {
                setSelectedCategory(cat);
                setSelectedSeriesId(null);
              }}
            >
              {cat}
            </Badge>
          ))}
        </div>

        {/* Series Section */}
        {series.length > 0 && (
          <div className="mb-12">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <FolderOpen className="text-[#6BCB77]" /> 精選系列
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
              <div 
                onClick={() => setSelectedSeriesId(null)}
                className={`flex-shrink-0 w-48 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                  !selectedSeriesId ? 'border-[#6BCB77] bg-[#6BCB77]/5 shadow-md' : 'border-gray-100 hover:border-[#6BCB77]/50'
                }`}
              >
                <div className="w-full aspect-square bg-gray-100 rounded-xl mb-3 flex items-center justify-center text-3xl">
                  🌈
                </div>
                <h3 className="font-bold text-center">所有節目</h3>
              </div>
              {series.map((s) => (
                <div 
                  key={s.id}
                  onClick={() => {
                    setSelectedSeriesId(s.id);
                    setSelectedCategory(null);
                  }}
                  className={`flex-shrink-0 w-48 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    selectedSeriesId === s.id ? 'border-[#6BCB77] bg-[#6BCB77]/5 shadow-md' : 'border-gray-100 hover:border-[#6BCB77]/50'
                  }`}
                >
                  <div className="w-full aspect-square bg-[#6BCB77]/10 rounded-xl mb-3 flex items-center justify-center text-3xl">
                    📁
                  </div>
                  <h3 className="font-bold text-center truncate">{s.title}</h3>
                  <p className="text-[10px] text-gray-400 text-center truncate">{s.authorName}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Podcast Grid */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            {selectedSeriesId ? (
              <>
                <FolderOpen className="text-[#6BCB77]" /> 
                {series.find(s => s.id === selectedSeriesId)?.title}
              </>
            ) : (
              <>
                <Mic className="text-[#FF6B6B]" /> 
                {selectedCategory && selectedCategory !== '全部' ? selectedCategory : '最新節目'}
              </>
            )}
          </h2>
          {selectedSeriesId && (
            <Button variant="ghost" size="sm" onClick={() => setSelectedSeriesId(null)}>
              查看全部
            </Button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-64 bg-gray-100 rounded-3xl animate-pulse" />
            ))}
          </div>
        ) : filteredPodcasts.length > 0 ? (
          <motion.div 
            layout
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            <AnimatePresence mode="popLayout">
              {filteredPodcasts.map((podcast: PodcastEpisode) => (
                <PodcastCard 
                  key={podcast.id} 
                  podcast={podcast} 
                  onPlay={() => setCurrentEpisode(podcast)}
                  isActive={currentEpisode?.id === podcast.id}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">🔍</div>
            <h3 className="text-2xl font-bold text-gray-400">找不到相關的 Podcast</h3>
            <p className="text-gray-400">換個關鍵字試試看吧！</p>
          </div>
        )}
      </main>

      {/* Global Audio Player */}
      <AnimatePresence>
        {currentEpisode && (
          <AudioPlayer 
            episode={currentEpisode} 
            onClose={() => setCurrentEpisode(null)} 
          />
        )}
      </AnimatePresence>

      {/* Dialogs */}
      <UploadDialog 
        open={isUploadOpen} 
        onOpenChange={setIsUploadOpen} 
      />
      <AIInterviewDialog
        open={isAIInterviewOpen}
        onOpenChange={setIsAIInterviewOpen}
      />
      <SeriesDialog
        open={isSeriesOpen}
        onOpenChange={setIsSeriesOpen}
      />
    </div>
  );
}
