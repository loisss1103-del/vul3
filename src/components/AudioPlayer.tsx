import React, { useState, useRef, useEffect } from 'react';
import { PodcastEpisode } from '../types';
import { motion } from 'motion/react';
import { Play, Pause, SkipBack, SkipForward, X, Volume2, VolumeX } from 'lucide-react';
import { Slider } from './ui/slider';
import { Button } from './ui/button';

interface AudioPlayerProps {
  episode: PodcastEpisode;
  onClose: () => void;
}

export function AudioPlayer({ episode, onClose }: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.play().catch(e => console.log("Auto-play blocked"));
      setIsPlaying(true);
    }
  }, [episode.id]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleSliderChange = (value: number[]) => {
    if (audioRef.current) {
      audioRef.current.currentTime = value[0];
      setCurrentTime(value[0]);
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <motion.div
      initial={{ y: 100 }}
      animate={{ y: 0 }}
      exit={{ y: 100 }}
      className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-2xl px-4 py-3 md:py-4"
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-4">
        <audio
          ref={audioRef}
          src={episode.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => setIsPlaying(false)}
        />

        {/* Info */}
        <div className="flex items-center gap-4 w-full md:w-1/4">
          <div className="w-12 h-12 bg-[#FFD93D] rounded-lg flex items-center justify-center text-2xl shrink-0">
            🎙️
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-sm truncate">{episode.title}</h4>
            <p className="text-xs text-gray-500 truncate">{episode.authorName}</p>
          </div>
          <Button variant="ghost" size="icon" className="md:hidden ml-auto" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-1 w-full md:w-2/4">
          <div className="flex items-center gap-6">
            <Button variant="ghost" size="icon" className="text-gray-400 hover:text-[#2D2D2D]">
              <SkipBack className="w-5 h-5 fill-current" />
            </Button>
            <Button 
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-[#2D2D2D] hover:bg-[#444] text-white flex items-center justify-center shadow-lg"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
            </Button>
            <Button variant="ghost" size="icon" className="text-gray-400 hover:text-[#2D2D2D]">
              <SkipForward className="w-5 h-5 fill-current" />
            </Button>
          </div>
          
          <div className="flex items-center gap-3 w-full">
            <span className="text-[10px] font-mono text-gray-400 w-8 text-right">{formatTime(currentTime)}</span>
            <Slider
              value={[currentTime]}
              max={duration || 100}
              step={0.1}
              onValueChange={handleSliderChange}
              className="flex-1"
            />
            <span className="text-[10px] font-mono text-gray-400 w-8">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Volume & Close */}
        <div className="hidden md:flex items-center justify-end gap-4 w-1/4">
          <div className="flex items-center gap-2 w-32">
            <Button variant="ghost" size="icon" onClick={() => setIsMuted(!isMuted)}>
              {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </Button>
            <Slider
              value={[isMuted ? 0 : volume]}
              max={1}
              step={0.01}
              onValueChange={(v) => {
                setVolume(v[0]);
                if (audioRef.current) audioRef.current.volume = v[0];
                setIsMuted(v[0] === 0);
              }}
            />
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
