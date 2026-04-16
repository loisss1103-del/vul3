import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { FolderPlus, Loader2 } from 'lucide-react';

interface SeriesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SeriesDialog({ open, onOpenChange }: SeriesDialogProps) {
  const { user, profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title) return;

    setIsCreating(true);
    try {
      await addDoc(collection(db, 'series'), {
        title,
        description,
        authorUid: user.uid,
        authorName: profile?.displayName || '匿名同學',
        createdAt: new Date().toISOString(),
      });
      onOpenChange(false);
      setTitle('');
      setDescription('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'series');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold flex items-center gap-2">
            <FolderPlus className="text-[#6BCB77]" /> 創建新系列
          </DialogTitle>
          <DialogDescription>
            將你的 Podcast 整理成系列，讓聽眾更容易找到相關內容。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="series-title">系列名稱</Label>
            <Input 
              id="series-title" 
              placeholder="例如：我的校園冒險、科學小實驗..." 
              required 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border-2"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="series-description">系列簡介</Label>
            <Textarea 
              id="series-description" 
              placeholder="簡單介紹一下這個系列包含什麼內容..." 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl border-2 min-h-[100px]"
            />
          </div>

          <DialogFooter>
            <Button 
              type="submit" 
              disabled={isCreating || !title}
              className="w-full rounded-full bg-[#6BCB77] hover:bg-[#5bb866] text-white font-bold h-12"
            >
              {isCreating ? <Loader2 className="animate-spin mr-2" /> : null}
              創建系列
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
