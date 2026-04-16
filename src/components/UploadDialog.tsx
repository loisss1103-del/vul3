import React, { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, query, where, getDocs } from 'firebase/firestore';
import { Mic, Upload, Music, Loader2, CheckCircle2, FolderOpen, Square } from 'lucide-react';
import { Series } from '../types';

interface UploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadDialog({ open, onOpenChange }: UploadDialogProps) {
  const { user, profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('校園生活');
  const [seriesId, setSeriesId] = useState<string>('none');
  const [userSeries, setUserSeries] = useState<Series[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [uploadMode, setUploadMode] = useState<'upload' | 'record'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (open && user) {
      const fetchSeries = async () => {
        const q = query(collection(db, 'series'), where('authorUid', '==', user.uid));
        const snapshot = await getDocs(q);
        const items: Series[] = [];
        snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() } as Series));
        setUserSeries(items);
      };
      fetchSeries();
    }
  }, [open, user]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], `recording-${Date.now()}.webm`, { type: 'audio/webm' });
        setAudioFile(file);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Error accessing microphone', error);
      alert('無法存取麥克風，請檢查權限。');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setAudioFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !audioFile) return;

    setIsUploading(true);
    try {
      let audioUrl = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
      
      if (audioFile.size < 2 * 1024 * 1024) {
        audioUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(audioFile);
        });
      }

      await addDoc(collection(db, 'podcasts'), {
        title,
        description,
        category,
        seriesId: seriesId === 'none' ? null : seriesId,
        audioUrl,
        authorUid: user.uid,
        authorName: profile?.displayName || '匿名同學',
        duration: 180,
        likesCount: 0,
        createdAt: new Date().toISOString(),
      });

      setIsSuccess(true);
      setTimeout(() => {
        onOpenChange(false);
        resetForm();
      }, 2000);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'podcasts');
    } finally {
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategory('校園生活');
    setSeriesId('none');
    setAudioFile(null);
    setIsSuccess(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold flex items-center gap-2">
            <Mic className="text-[#FF6B6B]" /> 上傳你的 Podcast
          </DialogTitle>
          <DialogDescription>
            分享你的故事，讓大家都能聽見！
          </DialogDescription>
        </DialogHeader>

        {isSuccess ? (
          <div className="py-12 flex flex-col items-center justify-center text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500 mb-4 animate-bounce" />
            <h3 className="text-xl font-bold">上傳成功！</h3>
            <p className="text-gray-500">你的聲音已經傳遍校園囉～</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">標題</Label>
              <Input 
                id="title" 
                placeholder="給你的 Podcast 取個酷標題" 
                required 
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border-2 focus-visible:ring-[#FFD93D]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">分類</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="rounded-xl border-2">
                  <SelectValue placeholder="選擇分類" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="校園生活">校園生活</SelectItem>
                  <SelectItem value="故事分享">故事分享</SelectItem>
                  <SelectItem value="科學知識">科學知識</SelectItem>
                  <SelectItem value="英語學習">英語學習</SelectItem>
                  <SelectItem value="音樂欣賞">音樂欣賞</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="series">加入系列 (選填)</Label>
              <Select value={seriesId} onValueChange={setSeriesId}>
                <SelectTrigger className="rounded-xl border-2 w-full">
                  <SelectValue>
                    {seriesId === 'none' ? '不加入系列' : userSeries.find(s => s.id === seriesId)?.title || '選擇系列'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不加入系列</SelectItem>
                  {userSeries.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">簡介</Label>
              <Textarea 
                id="description" 
                placeholder="簡單介紹一下你的內容吧..." 
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-xl border-2 focus-visible:ring-[#FFD93D] min-h-[100px]"
              />
            </div>

            <div className="space-y-4">
              <div className="flex p-1 bg-gray-100 rounded-xl">
                <Button 
                  type="button"
                  variant={uploadMode === 'upload' ? 'secondary' : 'ghost'}
                  className={`flex-1 rounded-lg h-9 text-sm ${uploadMode === 'upload' ? 'bg-white shadow-sm' : ''}`}
                  onClick={() => setUploadMode('upload')}
                >
                  <Upload className="w-4 h-4 mr-2" /> 檔案上傳
                </Button>
                <Button 
                  type="button"
                  variant={uploadMode === 'record' ? 'secondary' : 'ghost'}
                  className={`flex-1 rounded-lg h-9 text-sm ${uploadMode === 'record' ? 'bg-white shadow-sm' : ''}`}
                  onClick={() => setUploadMode('record')}
                >
                  <Mic className="w-4 h-4 mr-2" /> 線上錄音
                </Button>
              </div>

              {uploadMode === 'upload' ? (
                <div className="space-y-2">
                  <Label>音檔上傳</Label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                      audioFile ? 'border-green-400 bg-green-50' : 'border-gray-200 hover:border-[#FFD93D] hover:bg-[#FFF9E6]'
                    }`}
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      className="hidden" 
                      accept="audio/*" 
                      onChange={handleFileChange}
                    />
                    {audioFile ? (
                      <>
                        <Music className="w-10 h-10 text-green-500 mb-2" />
                        <p className="text-sm font-medium text-green-700">{audioFile.name}</p>
                        <p className="text-xs text-green-600">已選擇音檔</p>
                      </>
                    ) : (
                      <>
                        <Upload className="w-10 h-10 text-gray-400 mb-2" />
                        <p className="text-sm font-medium text-gray-600">點擊或拖曳音檔至此</p>
                        <p className="text-xs text-gray-400">支援 MP3, WAV 等格式</p>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>線上錄音</Label>
                  <div className="border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center border-gray-200 bg-gray-50">
                    {isRecording ? (
                      <div className="flex flex-col items-center gap-4">
                        <div className="flex items-center gap-2 text-red-500 font-bold animate-pulse">
                          <div className="w-3 h-3 bg-red-500 rounded-full" />
                          錄音中 {formatTime(recordingTime)}
                        </div>
                        <Button 
                          type="button"
                          variant="destructive" 
                          className="rounded-full h-16 w-16 shadow-lg"
                          onClick={stopRecording}
                        >
                          <Square className="w-8 h-8 fill-current" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-4">
                        {audioFile && uploadMode === 'record' ? (
                          <>
                            <div className="flex items-center gap-2 text-green-600 font-bold">
                              <CheckCircle2 className="w-5 h-5" /> 錄音已完成
                            </div>
                            <audio src={URL.createObjectURL(audioFile)} controls className="h-10" />
                            <Button 
                              type="button"
                              variant="outline" 
                              className="rounded-full"
                              onClick={startRecording}
                            >
                              <Mic className="w-4 h-4 mr-2" /> 重新錄製
                            </Button>
                          </>
                        ) : (
                          <>
                            <p className="text-sm text-gray-500 mb-2">準備好了嗎？點擊開始錄音</p>
                            <Button 
                              type="button"
                              className="rounded-full h-16 w-16 bg-[#FF6B6B] hover:bg-[#ff5252] shadow-lg"
                              onClick={startRecording}
                            >
                              <Mic className="w-8 h-8" />
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button 
                type="submit" 
                disabled={isUploading || !audioFile}
                className="w-full rounded-full bg-[#FF6B6B] hover:bg-[#ff5252] text-white font-bold h-12"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    上傳中...
                  </>
                ) : (
                  '開始分享聲音'
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
