export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  email: string;
  grade?: string;
  school?: string;
  createdAt: string;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  description: string;
  audioUrl: string;
  authorUid: string;
  authorName: string;
  category: string;
  grade: string;
  duration: number;
  likesCount: number;
  commentsCount?: number;
  seriesId?: string;
  createdAt: string;
}

export interface Series {
  id: string;
  title: string;
  description: string;
  authorUid: string;
  authorName: string;
  coverUrl?: string;
  createdAt: string;
}

export interface Comment {
  id: string;
  podcastId: string;
  authorUid: string;
  authorName: string;
  authorPhotoURL: string;
  content: string;
  createdAt: string;
}
