export type VoteValue = 'approve' | 'remove' | 'skip';
export type CollabStatus = 'pending' | 'resolved' | 'expired' | 'cancelled';

export type Vote = {
  mod: string;
  vote: VoteValue;
  note?: string;
  timestamp: number;
};

export type Collaboration = {
  postId: string; // full T3 id like "t3_abc123"
  postTitle: string;
  postPermalink: string; // relative like "/r/sub/comments/xxx/"
  flaggedBy: string;
  flaggedAt: number;
  reason?: string;
  status: CollabStatus;
  votes: Vote[];
  resolvedAction?: 'approved' | 'removed';
  resolvedAt?: number;
  resolveError?: string;
};

export type AppSettings = { expiryDays: number; voteThreshold: number };

export type QueueResponse = { collaborations: Collaboration[]; username: string };
export type HistoryResponse = { collaborations: Collaboration[]; username: string };
export type VoteRequest = { postId: string; vote: VoteValue; note?: string };
export type VoteResponse = { collaboration: Collaboration };
export type UnflagRequest = { postId: string };
export type UnflagResponse = { collaboration: Collaboration };
export type InitResponse = { pendingCount: number; username: string };
export type SettingsResponse = { settings: AppSettings };
export type SettingsRequest = { expiryDays: number; voteThreshold: number };
