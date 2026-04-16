import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, query, where, orderBy, onSnapshot, doc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../AuthContext';
import { Comment } from '../types';
import { Send, MessageSquare, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { zhTW } from 'date-fns/locale';

interface CommentsDialogProps {
  podcastId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommentsDialog({ podcastId, open, onOpenChange }: CommentsDialogProps) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !podcastId) return;

    const q = query(
      collection(db, 'comments'),
      where('podcastId', '==', podcastId),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: Comment[] = [];
      snapshot.forEach(doc => {
        items.push({ id: doc.id, ...doc.data() } as Comment);
      });
      setComments(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'comments');
    });

    return () => unsubscribe();
  }, [open, podcastId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'comments'), {
        podcastId,
        authorUid: user.uid,
        authorName: profile.displayName,
        authorPhotoURL: profile.photoURL,
        content: newComment.trim(),
        createdAt: new Date().toISOString()
      });

      // Update podcast comments count (optional denormalization)
      await updateDoc(doc(db, 'podcasts', podcastId), {
        commentsCount: increment(1)
      });

      setNewComment('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'comments');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px] max-h-[80vh] flex flex-col p-0 overflow-hidden rounded-3xl">
        <DialogHeader className="p-6 border-b">
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#4D96FF]" /> 
            留言評論 ({comments.length})
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {comments.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <p>還沒有留言喔，快來當第一個吧！</p>
            </div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="flex gap-3">
                <Avatar className="w-8 h-8 shrink-0">
                  <AvatarImage src={comment.authorPhotoURL} />
                  <AvatarFallback>{comment.authorName?.[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="bg-gray-100 rounded-2xl px-4 py-2 inline-block max-w-full">
                    <p className="text-xs font-bold text-gray-700 mb-1">{comment.authorName}</p>
                    <p className="text-sm text-gray-800 break-words">{comment.content}</p>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1 ml-2">
                    {comment.createdAt ? formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true, locale: zhTW }) : '剛剛'}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t bg-gray-50/50">
          {user ? (
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                placeholder="寫下你的評論..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="rounded-full border-2 focus-visible:ring-[#4D96FF]"
                disabled={isSubmitting}
              />
              <Button 
                type="submit" 
                size="icon" 
                className="rounded-full bg-[#4D96FF] hover:bg-[#3b82f6] shrink-0"
                disabled={!newComment.trim() || isSubmitting}
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          ) : (
            <p className="text-center text-sm text-gray-500 py-2">
              登入後即可留言參與討論喔！
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
