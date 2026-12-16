export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      conversation_participants: {
        Row: {
          conversation_id: string;
          member_id: string;
          last_read_at: string | null;
        };
        Insert: {
          conversation_id: string;
          member_id: string;
          last_read_at?: string | null;
        };
        Update: {
          conversation_id?: string;
          member_id?: string;
          last_read_at?: string | null;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          pair_key: string;
          last_message_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          pair_key: string;
          last_message_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          pair_key?: string;
          last_message_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      courses: {
        Row: {
          id: string;
          name: string;
          code: string;
          instructor: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code: string;
          instructor: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string;
          instructor?: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      disciplines: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      event_attendees: {
        Row: {
          event_id: string;
          member_id: string;
          created_at: string;
        };
        Insert: {
          event_id: string;
          member_id: string;
          created_at?: string;
        };
        Update: {
          event_id?: string;
          member_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          kind: string;
          title: string;
          description: string | null;
          starts_at: string;
          ends_at: string;
          all_day: boolean;
          address_line: string | null;
          city: string | null;
          image_url: string | null;
          meeting_url: string | null;
          color: string;
          guest_count: number;
          organizer_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          kind?: string;
          title: string;
          description?: string | null;
          starts_at: string;
          ends_at: string;
          all_day?: boolean;
          address_line?: string | null;
          city?: string | null;
          image_url?: string | null;
          meeting_url?: string | null;
          color?: string;
          guest_count?: number;
          organizer_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          kind?: string;
          title?: string;
          description?: string | null;
          starts_at?: string;
          ends_at?: string;
          all_day?: boolean;
          address_line?: string | null;
          city?: string | null;
          image_url?: string | null;
          meeting_url?: string | null;
          color?: string;
          guest_count?: number;
          organizer_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      files: {
        Row: {
          id: string;
          task_id: string | null;
          name: string;
          extension: string | null;
          kind: string | null;
          mime_type: string;
          size_bytes: number;
          bucket_id: string;
          object_name: string;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id?: string | null;
          name: string;
          extension?: never;
          kind?: never;
          mime_type: string;
          size_bytes: number;
          bucket_id?: string;
          object_name: string;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string | null;
          name?: string;
          extension?: never;
          kind?: never;
          mime_type?: string;
          size_bytes?: number;
          bucket_id?: string;
          object_name?: string;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      member_follows: {
        Row: {
          follower_id: string;
          followee_id: string;
          created_at: string;
        };
        Insert: {
          follower_id: string;
          followee_id: string;
          created_at?: string;
        };
        Update: {
          follower_id?: string;
          followee_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      members: {
        Row: {
          id: string;
          member_number: number;
          full_name: string;
          username: string;
          email: string | null;
          job_title: string;
          discipline_id: string | null;
          bio: string | null;
          avatar_url: string | null;
          last_seen_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          member_number?: never;
          full_name: string;
          username: string;
          email?: string | null;
          job_title: string;
          discipline_id?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          last_seen_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          member_number?: never;
          full_name?: string;
          username?: string;
          email?: string | null;
          job_title?: string;
          discipline_id?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          last_seen_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string | null;
          body: string | null;
          attachment_path: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id?: string | null;
          body?: string | null;
          attachment_path?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          sender_id?: string | null;
          body?: string | null;
          attachment_path?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          recipient_id: string;
          type: string;
          title: string;
          body: string | null;
          link_path: string | null;
          dedupe_key: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_id: string;
          type: string;
          title: string;
          body?: string | null;
          link_path?: string | null;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          recipient_id?: string;
          type?: string;
          title?: string;
          body?: string | null;
          link_path?: string | null;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          color: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          color?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      task_assignees: {
        Row: {
          task_id: string;
          member_id: string;
          is_lead: boolean;
          assigned_at: string;
        };
        Insert: {
          task_id: string;
          member_id: string;
          is_lead?: boolean;
          assigned_at?: string;
        };
        Update: {
          task_id?: string;
          member_id?: string;
          is_lead?: boolean;
          assigned_at?: string;
        };
        Relationships: [];
      };
      task_checklist_items: {
        Row: {
          id: string;
          task_id: string;
          position: number;
          title: string;
          is_done: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          position: number;
          title: string;
          is_done?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          position?: number;
          title?: string;
          is_done?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      task_tags: {
        Row: {
          task_id: string;
          tag_id: string;
          position: number;
        };
        Insert: {
          task_id: string;
          tag_id: string;
          position?: number;
        };
        Update: {
          task_id?: string;
          tag_id?: string;
          position?: number;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          task_number: number;
          title: string;
          description: string | null;
          status: string;
          priority: string;
          estimate_minutes: number | null;
          starts_at: string | null;
          due_at: string | null;
          cover_image_url: string | null;
          board_position: number;
          created_by: string | null;
          started_at: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
          course_id: string | null;
        };
        Insert: {
          id?: string;
          task_number?: never;
          title: string;
          description?: string | null;
          status?: string;
          priority?: string;
          estimate_minutes?: number | null;
          starts_at?: string | null;
          due_at?: string | null;
          cover_image_url?: string | null;
          board_position?: number;
          created_by?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          course_id?: string | null;
        };
        Update: {
          id?: string;
          task_number?: never;
          title?: string;
          description?: string | null;
          status?: string;
          priority?: string;
          estimate_minutes?: number | null;
          starts_at?: string | null;
          due_at?: string | null;
          cover_image_url?: string | null;
          board_position?: number;
          created_by?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          course_id?: string | null;
        };
        Relationships: [];
      };
      workspace_settings: {
        Row: {
          id: boolean;
          owner_member_id: string;
          language: string;
          timezone: string;
          time_format: string;
          notify_message: boolean;
          notify_task_update: boolean;
          notify_task_deadline: boolean;
          notify_mentor_help: boolean;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          owner_member_id: string;
          language?: string;
          timezone?: string;
          time_format?: string;
          notify_message?: boolean;
          notify_task_update?: boolean;
          notify_task_deadline?: boolean;
          notify_mentor_help?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: boolean;
          owner_member_id?: string;
          language?: string;
          timezone?: string;
          time_format?: string;
          notify_message?: boolean;
          notify_task_update?: boolean;
          notify_task_deadline?: boolean;
          notify_mentor_help?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      conversation_overview: {
        Row: {
          id: string | null;
          last_message_at: string | null;
          created_at: string | null;
          counterpart_id: string | null;
          counterpart_name: string | null;
          counterpart_avatar_url: string | null;
          counterpart_last_seen_at: string | null;
          last_message_id: string | null;
          last_message_body: string | null;
          last_message_has_attachment: boolean | null;
          last_message_from_me: boolean | null;
          last_message_created_at: string | null;
          last_read_at: string | null;
          unread_count: number | null;
          last_message_read: boolean | null;
        };
        Relationships: [];
      };
      member_overview: {
        Row: {
          id: string | null;
          member_number: number | null;
          full_name: string | null;
          username: string | null;
          email: string | null;
          job_title: string | null;
          discipline_id: string | null;
          discipline_name: string | null;
          discipline_slug: string | null;
          bio: string | null;
          avatar_url: string | null;
          last_seen_at: string | null;
          created_at: string | null;
          updated_at: string | null;
          is_owner: boolean | null;
          task_count: number | null;
          follower_count: number | null;
          is_followed: boolean | null;
          last_interaction_at: string | null;
        };
        Relationships: [];
      };
      task_overview: {
        Row: {
          id: string | null;
          task_number: number | null;
          title: string | null;
          description: string | null;
          status: string | null;
          priority: string | null;
          estimate_minutes: number | null;
          starts_at: string | null;
          due_at: string | null;
          cover_image_url: string | null;
          board_position: number | null;
          created_by: string | null;
          started_at: string | null;
          completed_at: string | null;
          created_at: string | null;
          updated_at: string | null;
          checklist_total: number | null;
          checklist_done: number | null;
          progress_pct: number | null;
          is_overdue: boolean | null;
          display_status: string | null;
          board_column: string | null;
          assignee_ids: string[] | null;
          assignees: Json | null;
          tag_ids: string[] | null;
          tags: Json | null;
          last_file_at: string | null;
          course_id: string | null;
          course_name: string | null;
          course_code: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      create_task: {
        Args: {
          p_title: string;
          p_assignee?: string;
          p_starts_at?: string;
          p_due_at?: string;
          p_description?: string;
          p_status?: string;
          p_priority?: string;
          p_estimate_minutes?: number;
          p_tag_ids?: string[];
          p_checklist?: string[];
          p_cover_image_url?: string;
        };
        Returns: string;
      };
      dashboard_stats: {
        Args: { p_from: string; p_to: string };
        Returns: Json;
      };
      mark_conversation_read: {
        Args: { p_conversation_id: string };
        Returns: string;
      };
      move_task: {
        Args: { p_task_id: string; p_column: string; p_position: number };
        Returns: undefined;
      };
      refresh_deadline_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      reorder_checklist: {
        Args: { p_task_id: string; p_ids: string[] };
        Returns: undefined;
      };
      start_conversation: {
        Args: { p_member_id: string };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
