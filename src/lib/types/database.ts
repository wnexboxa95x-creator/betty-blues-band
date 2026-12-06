export type Instrument = "voz" | "guitarra" | "bajo" | "bateria" | "teclados";
export type AppRole = "admin" | "member";
export type EventType = "ensayo" | "concierto" | "otro";
export type RsvpStatus = "pendiente" | "confirmado" | "rechazado";

// NOTE: these are `type` aliases, not `interface`s, on purpose. With
// @supabase/postgrest-js 2.x, using `interface` for Row/Insert/Update here
// makes the client's generic inference collapse `.insert()`/`.upsert()`
// payload types to `never` (reads are unaffected) — switching to `type`
// fixes it.
export type Profile = {
  id: string;
  full_name: string;
  app_role: AppRole;
  instrument: Instrument;
  phone: string | null;
  email: string;
  created_at: string;
};

export type BandEvent = {
  id: string;
  type: EventType;
  title: string;
  date: string;
  time: string | null;
  location: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
};

export type EventAttendee = {
  event_id: string;
  user_id: string;
  status: RsvpStatus;
};

export type Message = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export type MessageReaction = {
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type SetlistSong = {
  id: string;
  title: string;
  artist: string | null;
  link: string | null;
  position: number;
  added_by: string;
  created_at: string;
};

export type Proposal = {
  id: string;
  title: string;
  artist: string | null;
  link: string | null;
  proposed_by: string;
  created_at: string;
};

export type ProposalVote = {
  proposal_id: string;
  voter_id: string;
  created_at: string;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
};

type ProfileInsert = {
  id: string;
  full_name: string;
  email: string;
  app_role?: AppRole;
  instrument?: Instrument;
  phone?: string | null;
  created_at?: string;
};

type BandEventInsert = {
  type: EventType;
  title: string;
  date: string;
  created_by: string;
  id?: string;
  time?: string | null;
  location?: string | null;
  notes?: string | null;
  created_at?: string;
};

type EventAttendeeInsert = {
  event_id: string;
  user_id: string;
  status?: RsvpStatus;
};

type MessageInsert = {
  author_id: string;
  body: string;
  id?: string;
  created_at?: string;
};

type SetlistSongInsert = {
  title: string;
  added_by: string;
  id?: string;
  artist?: string | null;
  link?: string | null;
  position?: number;
  created_at?: string;
};

type ProposalInsert = {
  title: string;
  proposed_by: string;
  id?: string;
  artist?: string | null;
  link?: string | null;
  created_at?: string;
};

type ProposalVoteInsert = {
  proposal_id: string;
  voter_id: string;
  created_at?: string;
};

type PushSubscriptionInsert = {
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  id?: string;
  created_at?: string;
};

type MessageReactionInsert = {
  message_id: string;
  user_id: string;
  emoji: string;
  created_at?: string;
};

// Minimal Database type for the Supabase client generics. Hand-written to
// match schema.sql; regenerate with `supabase gen types` if the schema
// evolves significantly.
export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: Partial<ProfileInsert>;
        Relationships: [];
      };
      events: {
        Row: BandEvent;
        Insert: BandEventInsert;
        Update: Partial<BandEventInsert>;
        Relationships: [];
      };
      event_attendees: {
        Row: EventAttendee;
        Insert: EventAttendeeInsert;
        Update: Partial<EventAttendeeInsert>;
        Relationships: [];
      };
      messages: {
        Row: Message;
        Insert: MessageInsert;
        Update: Partial<MessageInsert>;
        Relationships: [];
      };
      setlist_songs: {
        Row: SetlistSong;
        Insert: SetlistSongInsert;
        Update: Partial<SetlistSongInsert>;
        Relationships: [];
      };
      proposals: {
        Row: Proposal;
        Insert: ProposalInsert;
        Update: Partial<ProposalInsert>;
        Relationships: [];
      };
      proposal_votes: {
        Row: ProposalVote;
        Insert: ProposalVoteInsert;
        Update: Partial<ProposalVoteInsert>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: PushSubscriptionRow;
        Insert: PushSubscriptionInsert;
        Update: Partial<PushSubscriptionInsert>;
        Relationships: [];
      };
      message_reactions: {
        Row: MessageReaction;
        Insert: MessageReactionInsert;
        Update: Partial<MessageReactionInsert>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
