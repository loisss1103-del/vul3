import React from 'react';
import { PodcastEpisode } from '../types';
import { Card, CardContent, CardFooter } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Play, Heart, Clock, User, MessageCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, updateDoc, increment } from 'firebase/firestore';
import { CommentsDialog } from './CommentsDialog';

interface PodcastCardProps {
  podcast: PodcastEpisode;
  onPlay: () => void;
  isActive: boolean;
}

export const PodcastCard: React.FC<PodcastCardProps> = ({ podcast, onPlay, isActive }) => {
  const [isCommentsOpen, setIsCommentsOpen] = React.useState(false);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await updateDoc(doc(db, 'podcasts', podcast.id), {
        likesCount: increment(1)
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `podcasts/${podcast.id}`);
    }
  };

  const colors = [
    'bg-[#FFD93D]', 'bg-[#FF6B6B]', 'bg-[#4D96FF]', 'bg-[#6BCB77]', 'bg-[#9B72AA]'
  ];
  const bgColor = colors[Math.abs(podcast.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)) % colors.length];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
    >
      <Card 
        className={`overflow-hidden border-2 transition-all cursor-pointer rounded-3xl group ${
          isActive ? 'border-[#FFD93D] ring-4 ring-[#FFD93D]/20' : 'border-gray-100 hover:border-[#FFD93D]'
        }`}
        onClick={onPlay}
      >
        <div className={`h-40 ${bgColor} relative flex items-center justify-center overflow-hidden`}>
          <div className="absolute inset-0 bg-black/5 group-hover:bg-black/0 transition-colors" />
          <span className="text-6xl transform group-hover:scale-110 transition-transform duration-300">
            {podcast.category === '故事分享' ? '📖' : 
             podcast.category === '科學知識' ? '🧪' : 
             podcast.category === '英語學習' ? '🔤' : 
             podcast.category === '音樂欣賞' ? '🎵' : '🎙️'}
          </span>
          
          <div className="absolute bottom-3 right-3">
            <Badge className="bg-white/90 text-gray-800 hover:bg-white">
              {podcast.category}
            </Badge>
          </div>

          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-xl">
              <Play className="w-8 h-8 text-[#2D2D2D] fill-current" />
            </div>
          </div>
        </div>

        <CardContent className="p-5">
          <h3 className="text-xl font-bold mb-2 line-clamp-1 group-hover:text-[#FF6B6B] transition-colors">
            {podcast.title}
          </h3>
          <p className="text-gray-500 text-sm line-clamp-2 mb-4 h-10">
            {podcast.description || '這個同學很懶，什麼都沒寫...'}
          </p>
          
          <div className="flex items-center justify-between text-xs text-gray-400">
            <div className="flex items-center gap-1">
              <User className="w-3 h-3" />
              <span>{podcast.authorName}</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{formatDistanceToNow(new Date(podcast.createdAt), { addSuffix: true, locale: zhTW })}</span>
            </div>
          </div>
        </CardContent>

        <CardFooter className="px-5 py-3 bg-gray-50/50 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <span className="text-xs bg-gray-200 px-2 py-0.5 rounded-full text-gray-600 font-medium">
              {Math.floor(podcast.duration / 60)}:{(podcast.duration % 60).toString().padStart(2, '0')}
            </span>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 gap-1 hover:text-[#4D96FF] hover:bg-[#4D96FF]/10 text-gray-600"
              onClick={(e) => {
                e.stopPropagation();
                setIsCommentsOpen(true);
              }}
            >
              <MessageCircle className="w-4 h-4" />
              <span>{podcast.commentsCount || 0}</span>
            </Button>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-8 gap-1 hover:text-red-500 hover:bg-red-50 text-gray-600"
            onClick={handleLike}
          >
            <Heart className={`w-4 h-4 ${podcast.likesCount > 0 ? 'fill-red-500 text-red-500' : ''}`} />
            <span>{podcast.likesCount}</span>
          </Button>
        </CardFooter>
      </Card>

      <CommentsDialog 
        open={isCommentsOpen} 
        onOpenChange={setIsCommentsOpen} 
        podcastId={podcast.id} 
      />
    </motion.div>
  );
}
